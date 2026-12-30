import { useEffect, useRef, useState } from "react";
import {
	Alert,
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogContentText,
	DialogTitle,
	Typography,
} from "@mui/material";
import pipelineServices from "@/services/pipeline";
import kubernetesService from "@/services/kubernetes";
import { useGlobalSnackbar } from "@/context/useGlobalSnackbar";
import { refreshKubernetesStatus } from "@/hooks/useKubernetesInstallations";
import type { KubernetesInstallation } from "@/types/kubernetes.types";
import { installationCommands } from "@/utils/kubernetes";
import { ManifestCodeBlock } from "../kubernetes/ManifestCodeBlock";

interface Props {
	open: boolean;
	onClose: () => void;
	pipelineId: string;
	pipelineName: string;
	onDeleted: () => void;
}

const DeletePipelineDialog = ({ open, onClose, pipelineId, pipelineName, onDeleted }: Props) => {
	const [isDeleting, setIsDeleting] = useState(false);
	const deleting = useRef(false);
	const [installations, setInstallations] = useState<KubernetesInstallation[] | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [loadAttempt, setLoadAttempt] = useState(0);
	const { showSnackbar } = useGlobalSnackbar();

	useEffect(() => {
		if (!open) return;
		let active = true;
		const controller = new AbortController();
		setLoading(true);
		setInstallations(null);
		setError("");
		kubernetesService
			.getPipelineInstallations(pipelineId, controller.signal)
			.then(data => {
				if (active) setInstallations(data ?? []);
			})
			.catch((error: unknown) => {
				if (active)
					setError(error instanceof Error ? error.message : "Could not load pipeline installations.");
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
			controller.abort();
		};
	}, [open, pipelineId, loadAttempt]);

	const handleDeletePipeline = async () => {
		if (deleting.current || loading || !installations) return;
		deleting.current = true;
		setIsDeleting(true);
		setError("");
		try {
			await pipelineServices.deletePipelineById(pipelineId);
		} catch (error: unknown) {
			setError(error instanceof Error ? error.message : "Failed to delete pipeline. Try again.");
			return;
		} finally {
			deleting.current = false;
			setIsDeleting(false);
		}
		onClose();
		onDeleted();
		refreshKubernetesStatus();
		showSnackbar(`Pipeline ${pipelineName} was deleted.`, "success");
	};

	return (
		<Dialog
			open={open}
			onClose={() => {
				if (!deleting.current) onClose();
			}}
			aria-busy={isDeleting}
			maxWidth="sm"
			fullWidth>
			<DialogTitle sx={{ color: "error.main", fontWeight: 600 }}>Delete Pipeline</DialogTitle>

			<DialogContent>
				<DialogContentText sx={{ mb: 2 }}>
					Permanently delete {pipelineName}? This action <strong>cannot be undone</strong>.
				</DialogContentText>

				<Typography variant="body2">
					<strong>Pipeline ID:</strong> {pipelineId}
				</Typography>
				<Typography variant="body2" sx={{ mb: 2 }}>
					<strong>Pipeline Name:</strong> {pipelineName}
				</Typography>

				<Alert severity="warning">
					The pipeline configuration will be removed and VM collectors will be detached. Associated
					Kubernetes installations and collector records will be deleted, and their credentials
					revoked. Running collectors may continue using their last configuration.
				</Alert>

				<div className="mt-4 min-w-0 space-y-3">
					{loading && (
						<p role="status" className="text-sm text-gray-500">
							Checking associated installations...
						</p>
					)}
					{!!installations?.length && (
						<>
							<p className="text-sm text-gray-700">
								To stop Kubernetes collectors, run these commands in each installation's cluster
								before deleting. The observability namespace is preserved. Save the commands if you
								need them later.
							</p>
							{installations.map(installation => (
								<ManifestCodeBlock
									key={installation.id}
									title={`Uninstall ${installation.name} in ${installation.cluster_name}`}
									code={installationCommands(installation.id).uninstall}
								/>
							))}
						</>
					)}
					{error && (
						<p role="alert" className="text-sm text-red-700">
							{error}
						</p>
					)}
					{!loading && !installations && (
						<Button variant="outlined" onClick={() => setLoadAttempt(attempt => attempt + 1)}>
							Retry loading installations
						</Button>
					)}
				</div>
			</DialogContent>

			<DialogActions>
				<Button autoFocus onClick={onClose} variant="outlined" disabled={isDeleting}>
					Cancel
				</Button>
				<Button
					onClick={handleDeletePipeline}
					variant="contained"
					color="error"
					disabled={isDeleting || loading || !installations}>
					{isDeleting ? "Deleting..." : "Delete"}
				</Button>
			</DialogActions>
		</Dialog>
	);
};

export default DeletePipelineDialog;
