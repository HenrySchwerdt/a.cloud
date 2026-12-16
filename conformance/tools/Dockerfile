ARG BASE_IMAGE=public.ecr.aws/docker/library/ubuntu:26.04
FROM ${BASE_IMAGE}
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update \
 && apt-get install -y --no-install-recommends litmus rclone cadaver curl ca-certificates python3 python3-requests nextcloud-desktop-cmd \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
