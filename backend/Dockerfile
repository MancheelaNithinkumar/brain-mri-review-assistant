FROM python:3.11-slim
WORKDIR /review
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend backend
COPY dist dist
COPY baseline.pt .
COPY reports/metrics.json reports/
CMD ["uvicorn","backend.main:app","--host","0.0.0.0","--no-access-log"]
