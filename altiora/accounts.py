"""Member accounts: password storage, password rules, two-step sign-in codes and sign-in limits.

Standard library only. Passwords are stored as scrypt hashes with a salt of their own; the password itself
is never stored or logged. Two-step codes are the six-digit codes an authenticator app shows (TOTP, RFC 6238).
"""
import base64
import hashlib
import hmac
import re
import secrets
import struct
import time
import urllib.parse

from .util import western

SCRYPT = {'n': 2 ** 15, 'r': 8, 'p': 1}
MIN_PASSWORD = 12
MAX_PASSWORD = 200
SETUP_LINK_DAYS = 7
SESSION_DAYS = 30
FAILS_PER_ACCOUNT = 5          # wrong passwords for one account ...
FAIL_WINDOW_MINUTES = 15       # ... within this time lock it for the same time
TRIES_PER_CONNECTION = 20      # sign-in tries from one connection in an hour
PASSWORD_CHECK = 'PASSWORD-CHECK:'
ROLES = ('member', 'editor', 'admin')
TWO_STEP_REQUIRED = ('editor', 'admin')

# The most used passwords, refused whatever their length (lower-cased, compared without spaces).
COMMON = {
    '123456789012', '1234567890123', '12345678901234', 'qwertyuiopas', 'qwertyuiop123', 'passwordpassword',
    'password1234', 'password12345', 'password123456', 'passw0rd1234', 'iloveyou1234', 'adminadmin123',
    'welcome12345', 'letmein12345', 'football1234', 'baseball1234', 'princess1234', 'sunshine1234',
    'abc123456789', 'aaaaaaaaaaaa', '111111111111', '000000000000', '123123123123', 'qwerty123456',
    '1q2w3e4r5t6y', 'zaq12wsxcde3', 'trustno11234', 'monkey123456', 'dragon123456', 'altiora12345',
    'projectaltiora', 'altiora123456', 'altiorapassword', 'towardshigher', 'changeme1234', 'password!234',
}


class PasswordProblem(ValueError):
    pass


def hash_password(password):
    salt = secrets.token_bytes(16)
    dk = hashlib.scrypt(password.encode('utf-8', 'surrogatepass'), salt=salt, dklen=32, maxmem=64 * 1024 * 1024, **SCRYPT)
    return 'scrypt$%d$%d$%d$%s$%s' % (SCRYPT['n'], SCRYPT['r'], SCRYPT['p'],
                                     base64.b64encode(salt).decode(), base64.b64encode(dk).decode())


def verify_password(password, stored):
    """True when the password matches. Takes the same time whether or not the account has a password."""
    if not isinstance(password, str) or len(password) > MAX_PASSWORD:
        return False
    try:
        kind, n, r, p, salt, dk = (stored or '').split('$')
        if kind != 'scrypt':
            raise ValueError
        n, r, p, salt, dk = int(n), int(r), int(p), base64.b64decode(salt), base64.b64decode(dk)
    except ValueError:
        # no password yet: still do the work, so the time taken does not tell which accounts exist
        hashlib.scrypt(b'x', salt=b'0' * 16, dklen=32, maxmem=64 * 1024 * 1024, **SCRYPT)
        return False
    got = hashlib.scrypt(password.encode('utf-8', 'surrogatepass'), salt=salt, dklen=len(dk), n=n, r=r, p=p, maxmem=64 * 1024 * 1024)
    return hmac.compare_digest(got, dk)


def password_problem(password, username=''):
    """A plain sentence saying why a new password is refused, or None."""
    if not isinstance(password, str) or len(password) < MIN_PASSWORD:
        return 'Use at least %d characters. A short sentence you will remember works well.' % MIN_PASSWORD
    if len(password) > MAX_PASSWORD:
        return 'Use at most %d characters.' % MAX_PASSWORD
    squashed = ''.join(password.lower().split())
    if squashed in COMMON or len(set(squashed)) < 4:
        return 'That password is one of the most guessed. Choose another.'
    if username and username.lower().replace('-', '') in squashed:
        return 'Do not use your username in your password.'
    return None


# ------------------------------------------------------------------ two-step sign-in (authenticator app codes)
def new_totp_secret():
    return base64.b32encode(secrets.token_bytes(20)).decode().rstrip('=')


def totp(secret, at=None, step=30, digits=6):
    key = base64.b32decode(secret + '=' * (-len(secret) % 8))
    counter = int((time.time() if at is None else at) // step)
    mac = hmac.new(key, struct.pack('>Q', counter), hashlib.sha1).digest()
    off = mac[-1] & 0x0f
    code = (struct.unpack('>I', mac[off:off + 4])[0] & 0x7fffffff) % (10 ** digits)
    return str(code).zfill(digits)


def totp_match(secret, code, at=None, window=1):
    """The time step of a matching code (the current one or one either side, for a phone clock that is a
    little off), or None. The caller refuses a step it has already accepted, so a code works only once."""
    code = ''.join(western(code).split())
    if not secret or not re.match(r'^[0-9]{6}$', code):
        return None
    t = time.time() if at is None else at
    for d in range(-window, window + 1):
        if hmac.compare_digest(totp(secret, t + d * 30), code):
            return int((t + d * 30) // 30)
    return None


def otpauth_uri(secret, username):
    label = urllib.parse.quote('Altiora:%s' % username)
    return 'otpauth://totp/%s?secret=%s&issuer=Altiora&digits=6&period=30' % (label, secret)


def public_account(a):
    """What may be shown about an account: never the password hash or the two-step secret."""
    return {k: a[k] for k in ('id', 'member_id', 'role', 'status', 'totp_on', 'has_password', 'created',
                              'suspended_on', 'suspended_reason')} if a else None


def new_token():
    return secrets.token_urlsafe(32)


def locked_out(two_step):
    return ('Nobody can use the admin area. From your own computer, against the database, run '
            'python3 tools/members.py create <id> --role admin --name "Your name" (or, for an existing account: '
            'role <id> admin, restore <id>%s). No code change is needed. '
            'EDITING.md, "If nobody can get into the admin area".' % (', link <id> or two-step-off <id>' if two_step else ' or link <id>'))


def usable_admins(accounts, two_step):
    """Admin accounts that can open the admin area now: active, a password chosen and, while that module is on, two-step sign-in on."""
    return [a['id'] for a in accounts
            if a['role'] == 'admin' and a['status'] == 'active' and a.get('has_password') and (a.get('totp_on') or not two_step)]
