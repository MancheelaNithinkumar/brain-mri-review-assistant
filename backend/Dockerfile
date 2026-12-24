FROM python:3.11-slim
WORKDIR /review
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend backend
COPY frontend/dist frontend/dist
COPY reports/metrics.json reports/split.json reports/
CMD ["uvicorn","backend.main:app","--host","0.0.0.0","--no-access-log"]
