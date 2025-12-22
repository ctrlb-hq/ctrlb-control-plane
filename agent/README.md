# CtrlB collector

The **CTRLB Agent** is a flexible telemetry collection agent that supports multiple backends including **OpenTelemetry Collector** and **Fluent Bit**. Once installed, it connects to the CTRLB backend, shares its runtime status, and receives its initial configuration. The agent can be managed remotely through a set of defined HTTP endpoints.

`INSTALLATION_ID` selects the runtime. A nonempty value starts Kubernetes managed mode; otherwise the collector starts VM mode. Configuration comes from environment variables and an optional `.env` in the working directory.

## Build and run a VM collector

Use Go 1.26. From the repository root, build the binary and copy the bootstrap configuration to a writable location:

```bash
CGO_ENABLED=0 go -C agent build -o /tmp/ctrlb-collector ./cmd/ctrlb_collector
cp agent/internal/config/config.yaml /tmp/ctrlb-collector-config.yaml

BACKEND_URL=http://localhost:8096 \
PIPELINE_NAME=test-pipeline \
STARTED_BY=dev@example.com \
AGENT_CONFIG_PATH=/tmp/ctrlb-collector-config.yaml \
/tmp/ctrlb-collector
```

The collector starts with the bootstrap file, registers with the backend, and saves the returned configuration to `AGENT_CONFIG_PATH`. A nonempty `PIPELINE_NAME` asks the backend to create a new default pipeline and attach this collector. If you omit that variable, use the authenticated [pipeline attachment API](../docs/backend/api-reference.md#pipelines) to assign the enrolled collector. Its file watcher applies later configuration changes. The working directory must also be writable because VM mode writes `app.log` there.

You can customize agent behavior using environment variables:

- `AGENT_TYPE`: Type of telemetry backend to use (`otel`, `fluent-bit`, `fluentbit`, `fb`). Default is `otel`
- `AGENT_CONFIG_PATH`: Path to the agent configuration file. Default is `./config.yaml`
- `BACKEND_URL`: URL of the backend server. Default is `http://pipeline.ctrlb.ai:8096`
- `PIPELINE_NAME`: Name of the pipeline (optional)
- `STARTED_BY`: User who started the agent (optional)

### Supported Backends

#### OpenTelemetry Collector (Default)
The OpenTelemetry Collector runs as an embedded library within the agent process.

```bash
export AGENT_TYPE=otel
export AGENT_CONFIG_PATH=./otel-config.yaml
./ctrlb_collector
```

#### Fluent Bit
Fluent Bit runs as a child process controlled by the agent via HTTP APIs.

```bash
export AGENT_TYPE=fluent-bit
export AGENT_CONFIG_PATH=./fluentbit-config.yaml
./ctrlb_collector
```

See [Fluent Bit Integration Guide](../docs/collector/fluentbit-integration.md) for detailed setup instructions.

The VM installation script expects release assets named `ctrlb-collector-<os>-<arch>`. The checked-in release workflows currently produce different names. Use a source build or a [container image](../docs/container-images.md) until the selected release provides compatible assets.

## 🐳 Docker Deployment

### Building the Fluent Bit Agent Image

Build the Docker image with Fluent Bit support:

```bash
docker build -f Dockerfile.fluentbit -t ctrlb-agent-fluentbit:latest .
```

### Running the Fluent Bit Agent Container

Run the agent container with Fluent Bit:

```bash
docker run -d \
  --name ctrlb-agent-fluentbit \
  -p 3421:3421 \
  -v $(pwd)/internal/config:/app/internal/config \
  -v /var/log:/var/log \
  -e BACKEND_URL=http://host.docker.internal:8096 \
  -e AGENT_TYPE=fluent-bit \
  -e AGENT_CONFIG_PATH=./internal/config/fb-conf.yaml \
  -e PORT=3421 \
  ctrlb-agent-fluentbit:latest
```

**Configuration Options:**

- `-p 3421:3421` – Exposes the agent API port
- `-v $(pwd)/internal/config:/app/internal/config` – Mounts config directory for dynamic updates
- `-v /var/log:/var/log` – Mounts host logs for collection (optional)
- `-e BACKEND_URL` – Backend server URL (use `host.docker.internal` for local development)
- `-e AGENT_TYPE=fluent-bit` – Specifies Fluent Bit as the telemetry backend
- `-e AGENT_CONFIG_PATH` – Path to Fluent Bit configuration file
- `-e PORT=3421` – Agent API port

**Useful Commands:**

```bash
# View agent logs
docker logs -f ctrlb-agent-fluentbit

# Stop the agent
docker stop ctrlb-agent-fluentbit

# Remove the container
docker rm ctrlb-agent-fluentbit

# Interactive mode (for testing)
docker run -it --rm \
  -e BACKEND_URL=http://host.docker.internal:8096 \
  ctrlb-agent-fluentbit:latest
```

---

## 🌐 Agent API Endpoints

Choose Kubernetes during pipeline setup, enter the collector-reachable control-plane URL and telemetry destination, and download or copy the generated installation manifest. Apply it to the intended cluster. The manifest runs one collector per eligible Linux node and provides its installation token, Kubernetes metadata, probes, and persistent node storage.

Setup and the manifest API currently default to `ghcr.io/ctrlb-hq/ctrlb-otel-collector:latest`, but the checked-in image workflows publish short commit tags. Enter a published tag or digest explicitly.

- [Kubernetes setup](../docs/kubernetes-setup.md)
- [Kubernetes behavior](../docs/kubernetes.md)
- [Management API and manifest](../docs/kubernetes-api.md)
- [Image builds and publication](../docs/container-images.md)

- `POST /agent/v1/start` – Start the telemetry collector (OTEL/Fluent Bit) without restarting the agent process.
- `POST /agent/v1/stop` – Stop the telemetry collector while keeping the agent process alive.
- `POST /agent/v1/shutdown` – Gracefully shut down the agent and collector.

Run the collector tests from its Go module:

```bash
go -C agent test ./...
```

- `POST /agent/v1/config` – Push updated configuration to the agent.

> ℹ️ On initial startup, the agent fetches its configuration automatically from the backend.

---

## 🛠️ Tech Stack

- **Go** – Core implementation language.
- **OpenTelemetry Collector** – Embedded telemetry collector (default).
- **Fluent Bit** – Lightweight log processor (alternative backend).
- **HTTP + Gorilla Mux** – Communication protocol and routing.

## 📚 Documentation

- [Fluent Bit Integration Guide](../docs/collector/fluentbit-integration.md)
- [Fluent Bit Quick Start](../docs/collector/fluentbit-quickstart.md)
- [Architecture Overview](../docs/architecture.md)

---

## 📄 License

AGPL License. See [LICENSE](../LICENSE) for more details.

See [LICENSE](LICENSE) for the collector license.
