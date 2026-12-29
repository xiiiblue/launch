FROM python:3.12-slim
WORKDIR /board
COPY --chown=65534:65534 board.py title.txt test_board.py ./
ENV PYTHONDONTWRITEBYTECODE=1
USER 65534
CMD ["python", "-m", "unittest", "-v"]
