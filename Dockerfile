# How Railway runs the site: one small Python server that builds the site from this repository and the
# approved profiles in the database, then serves only the built pages and the forms.
# See EDITING.md, "Running it on Railway".
FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
RUN useradd --system --uid 10001 --no-create-home altiora
USER altiora

CMD ["python3", "-m", "altiora.server", "--railway"]
