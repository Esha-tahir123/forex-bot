FROM python:3.11-slim
WORKDIR /app
COPY src/requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt
COPY src /app
ENV FLASK_APP=serve.py
EXPOSE 5000
CMD ["gunicorn", "-b", "0.0.0.0:5000", "serve:app", "--workers", "2"]