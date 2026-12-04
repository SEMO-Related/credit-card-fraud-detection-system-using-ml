FROM python:3.12-slim

WORKDIR /dashboard-site/server
COPY /dashboard-site/server/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY /dashboard-site/server/artifacts/ ./artifacts/
COPY /dashboard-site/server/main.py .

EXPOSE 9000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "9000", "--workers", "2"]