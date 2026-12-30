import { Dispatch, SetStateAction, useState } from "react";
import {
	Box,
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogContentText,
	DialogTitle,
	Drawer,
	IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import AddPipelineDetails from "@/components/pipelines/create/AddPipelineDetails";
import KubernetesSetup from "@/components/pipelines/kubernetes/KubernetesSetup";
import KubernetesEditorDrawer from "@/components/pipelines/editor/KubernetesEditorDrawer";
import { useGraphFlow } from "@/context/useGraphFlowContext";
import { refreshKubernetesStatus } from "@/hooks/useKubernetesInstallations";

interface AddPipelineSheetProps {
	isOpen: boolean;
	setIsOpen: Dispatch<SetStateAction<boolean>>;
}

const AddPipelineSheet = ({ isOpen, setIsOpen }: AddPipelineSheetProps) => {
	const [mode, setMode] = useState<"vm" | "kubernetes">();
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [kubernetesCreated, setKubernetesCreated] = useState(false);
	const [editing, setEditing] = useState<{ id: string; name: string }>();
	const { resetGraph, changesLog } = useGraphFlow();

	const close = () => {
		if (mode === "vm")
			for (const key of [
				"Sources",
				"Destination",
				"pipelinename",
				"selectedAgentIds",
				"changesLog",
				"platform",
				"agentType",
			])
				localStorage.removeItem(key);
		resetGraph();
		setMode(undefined);
		setKubernetesCreated(false);
		setIsDialogOpen(false);
		setIsOpen(false);
		refreshKubernetesStatus();
	};

	const requestClose = () => {
		if (mode || changesLog.length) setIsDialogOpen(true);
		else close();
	};

	return (
		<>
			<Drawer
				anchor="right"
				open={isOpen}
				onClose={requestClose}
				PaperProps={{
					role: "dialog",
					"aria-label": "Create a pipeline",
					sx: { width: "70vw" },
				}}>
				<IconButton
					onClick={requestClose}
					aria-label="Close"
					sx={{ position: "absolute", top: 8, right: 8, zIndex: 10 }}>
					<CloseIcon />
				</IconButton>

				<Box sx={{ height: "100%", overflow: "auto", pt: 4 }}>
					{!mode ? (
						<div className="mx-auto max-w-2xl space-y-5 px-4 py-10">
							<h2 className="text-2xl font-semibold">Where will collectors run?</h2>
							<button
								onClick={() => setMode("kubernetes")}
								className="w-full rounded-lg border p-5 text-left hover:border-blue-500">
								<span className="block text-lg font-medium">Kubernetes</span>
								<span className="mt-1 block text-sm text-gray-600">
									One collector per node, shared configuration, pod logs, and node/pod/container
									metrics.
								</span>
							</button>
							<button
								onClick={() => setMode("vm")}
								className="w-full rounded-lg border p-5 text-left hover:border-blue-500">
								<span className="block text-lg font-medium">Linux or macOS</span>
								<span className="mt-1 block text-sm text-gray-600">
									Install a collector directly on a VM or host.
								</span>
							</button>
						</div>
					) : (
						<div className="px-4 pb-6">
							{!kubernetesCreated && (
								<Button className="mb-4" onClick={() => setMode(undefined)}>
									Back to environments
								</Button>
							)}
							{mode === "kubernetes" ? (
								<KubernetesSetup
									onCreated={() => setKubernetesCreated(true)}
									onConfigure={(id, name) => setEditing({ id, name })}
								/>
							) : (
								<AddPipelineDetails />
							)}
						</div>
					)}
				</Box>
			</Drawer>

			{editing && (
				<KubernetesEditorDrawer
					pipelineId={editing.id}
					name={editing.name}
					initialEditMode
					onClose={() => {
						setEditing(undefined);
						refreshKubernetesStatus();
					}}
				/>
			)}

			<Dialog open={isDialogOpen} onClose={() => setIsDialogOpen(false)}>
				<DialogTitle>
					{kubernetesCreated ? "Close Kubernetes setup?" : "Discard unsaved setup?"}
				</DialogTitle>
				<DialogContent>
					<DialogContentText>
						{kubernetesCreated
							? "The installation and saved pipeline remain available. Keep a copy of the manifest or a download command; its installation token is available only during this setup session. Unsaved configuration edits will be lost."
							: "Unsaved form settings and configuration edits will be lost."}
					</DialogContentText>
				</DialogContent>
				<DialogActions>
					<Button variant="outlined" onClick={() => setIsDialogOpen(false)}>
						Continue setup
					</Button>
					<Button variant="contained" onClick={close}>
						Close setup
					</Button>
				</DialogActions>
			</Dialog>
		</>
	);
};

export default AddPipelineSheet;
