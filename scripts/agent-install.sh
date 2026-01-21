#!/bin/bash

set -e

COLLECTOR_NAME="ctrlb-collector"
COLLECTOR_VERSION="v0.2.1"
INSTALL_DIR="/opt/ctrlb/${COLLECTOR_NAME}"
ENV_FILE="${INSTALL_DIR}/.env"
CONFIG_FILE="${INSTALL_DIR}/config.yaml"
SERVICE_FILE="/etc/systemd/system/${COLLECTOR_NAME}.service"

# Read from env or prompt interactively
BACKEND_URL="${BACKEND_URL:-}"
PIPELINE_NAME="${PIPELINE_NAME:-}"
STARTED_BY="${STARTED_BY:-}"

# Require root
if [ "$EUID" -ne 0 ]; then
  echo "Error: run this script with sudo or as root."
  exit 1
fi

# Prompt if not provided
[ -z "$BACKEND_URL" ] && read -p "Enter backend URL: " BACKEND_URL
[ -z "$PIPELINE_NAME" ] && read -p "Enter pipeline name: " PIPELINE_NAME
[ -z "$STARTED_BY" ] && read -p "Enter started by (email): " STARTED_BY

# Validate required fields
if [[ -z "$BACKEND_URL" || -z "$PIPELINE_NAME" || -z "$STARTED_BY" ]]; then
  echo "Error: BACKEND_URL, PIPELINE_NAME, and STARTED_BY are required."
  exit 1
fi

# Detect arch/OS
ARCH=$(uname -m)
OS=$(uname -s | tr '[:upper:]' '[:lower:]')

case "$ARCH" in
  x86_64) ARCH="amd64" ;;
  aarch64) ARCH="arm64" ;;
  *)
    echo "Error: unsupported architecture: $ARCH"
    exit 1
    ;;
esac

# Download binary
DOWNLOAD_BASE_URL="https://github.com/ctrlb-hq/ctrlb-control-plane/releases/download"
BINARY_URL="${DOWNLOAD_BASE_URL}/${COLLECTOR_VERSION}/${COLLECTOR_NAME}-${OS}-${ARCH}"
BINARY_PATH="${INSTALL_DIR}/${COLLECTOR_NAME}"

echo "🔍 Downloading binary from: $BINARY_URL"

echo "📥 Downloading ${COLLECTOR_NAME} ${COLLECTOR_VERSION} for ${OS}/${ARCH}..."
mkdir -p "$INSTALL_DIR"
curl -L "$BINARY_URL" -o "$BINARY_PATH"
chmod +x "$BINARY_PATH"

# Write configuration
echo "Creating configuration..."


cat <<'EOF' > "$CONFIG_FILE"
exporters:
    debug: {}
processors: {}
receivers:
    otlp:
        protocols:
            grpc: {}
            http: {}
service:
    pipelines:
        logs/default:
            exporters:
                - debug
            processors: []
            receivers:
                - otlp
    telemetry:
        metrics:
            level: detailed
            readers:
                - pull:
                    exporter:
                        prometheus:
                            host: 0.0.0.0
                            port: 8888

EOF

# Write environment file
cat <<EOF > "$ENV_FILE"
BACKEND_URL=${BACKEND_URL}
PIPELINE_NAME=${PIPELINE_NAME}
STARTED_BY=${STARTED_BY}
AGENT_CONFIG_PATH=${CONFIG_FILE}
EOF

chmod 600 "$ENV_FILE"
chmod 644 "$CONFIG_FILE"

# Create systemd service
cat <<EOF > "$SERVICE_FILE"
[Unit]
Description=${COLLECTOR_NAME} Service
After=network.target

[Service]
User=root
ExecStart=${BINARY_PATH}
EnvironmentFile=${ENV_FILE}
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF

# Enable and start service
echo "Configuring systemd service..."
sudo systemctl daemon-reexec
sudo systemctl daemon-reload
sudo systemctl enable "$COLLECTOR_NAME"
sudo systemctl restart "$COLLECTOR_NAME"

echo "${COLLECTOR_NAME} is installed and running."
sudo systemctl status "$COLLECTOR_NAME" --no-pager
