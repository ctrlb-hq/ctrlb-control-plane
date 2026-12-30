package configcompiler

import (
	"strings"

	"github.com/ctrlb-hq/ctrlb-control-plane/backend/internal/models"
)

type AgentType string

const (
	AgentTypeOTEL      AgentType = "otel"
	AgentTypeFluentBit AgentType = "fluent-bit"
)

// NormalizeAgentType maps the spellings stored by older collectors and by the
// Kubernetes check-in ("OTEL", "", "fluentbit", "fb") to the canonical type.
// Unknown values are returned unchanged so that callers can reject them.
func NormalizeAgentType(agentType string) AgentType {
	switch strings.ToLower(strings.TrimSpace(agentType)) {
	case "", "otel":
		return AgentTypeOTEL
	case "fluent-bit", "fluentbit", "fb":
		return AgentTypeFluentBit
	default:
		return AgentType(agentType)
	}
}

// InferAgentType derives the agent type from the graph's component roles, for
// pipelines that have no collector attached yet.
func InferAgentType(graph models.PipelineGraph) AgentType {
	for _, node := range graph.Nodes {
		if fluentBitComponentRoles[node.ComponentRole] {
			return AgentTypeFluentBit
		}
	}
	return AgentTypeOTEL
}

// Pipeline represents an OTEL pipeline definition
type Pipeline struct {
	Receivers  []string `json:"receivers"`
	Processors []string `json:"processors,omitempty"`
	Exporters  []string `json:"exporters"`
}

// Pipelines is a map of pipeline names to pipeline definitions
type Pipelines map[string]Pipeline

// FBTagState tracks tag information through the pipeline
type FBTagState struct {
	Tag        string // The tag value
	SourceNode string // Node ID that emits this tag
}

// FBNodeInstance represents a potentially duplicated node instance
type FBNodeInstance struct {
	OriginalNodeID string
	InstanceIndex  int            // 0 for first/only instance, 1+ for duplicates
	Alias          string         // Unique alias for this instance
	Tag            string         // For inputs: the tag they emit
	MatchPattern   string         // For filters/outputs: the match pattern
	Config         map[string]any // The node config
	Role           string         // input, filter, or output
}
