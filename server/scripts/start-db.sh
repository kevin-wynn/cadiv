#!/bin/bash

CONTAINER_NAME="cadiv-postgres"
POSTGRES_USER="cadiv"
POSTGRES_PASSWORD="cadiv123"
POSTGRES_DB="cadiv"
PORT="5433"

# Check if container already exists
if docker ps -a --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
  # Check if it's running
  if docker ps --format '{{.Names}}' | grep -q "^${CONTAINER_NAME}$"; then
    echo "Container ${CONTAINER_NAME} is already running"
  else
    echo "Starting existing container ${CONTAINER_NAME}..."
    docker start ${CONTAINER_NAME}
  fi
else
  echo "Creating and starting new container ${CONTAINER_NAME}..."
  docker run -d \
    --name ${CONTAINER_NAME} \
    -e POSTGRES_USER=${POSTGRES_USER} \
    -e POSTGRES_PASSWORD=${POSTGRES_PASSWORD} \
    -e POSTGRES_DB=${POSTGRES_DB} \
    -p ${PORT}:5432 \
    postgres:16
fi

echo "PostgreSQL is available at localhost:${PORT}"
echo "Database: ${POSTGRES_DB}"
echo "User: ${POSTGRES_USER}"
