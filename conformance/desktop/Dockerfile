ARG BASE_IMAGE=public.ecr.aws/docker/library/ubuntu:26.04
FROM ${BASE_IMAGE}
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends nextcloud-desktop-cmd python3 python3-requests ca-certificates curl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY suite/ /app/suite/
ENTRYPOINT ["python3", "-u", "-m", "suite"]
