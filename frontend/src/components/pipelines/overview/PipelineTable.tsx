import { useEffect, useState } from "react";
import {
	Button,
	Drawer,
	IconButton,
	Paper,
	Table,
	TableBody,
	TableCell,
	TableContainer,
	TableHead,
	TableRow,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useGraphFlow } from "@/context/useGraphFlowContext";
import pipelineServices from "@/services/pipeline";
import kubernetesService from "@/services/kubernetes";
import type { KubernetesInstallation } from "@/types/kubernetes.types";
import { summarizeInstallations } from "@/utils/kubernetes";
import ViewPipelineDetails from "./ViewPipelineDetails";
import KubernetesPipelineDetails from "../kubernetes/KubernetesPipelineDetails";
import DeletePipelineDialog from "./DeletePipelineDialog";

interface PipelineRow {
	id: string | number;
	name: string;
	agents: number;
	incoming_bytes: number;
	outgoing_bytes: number;
	updatedAt: number;
}

const PipelineTable = () => {
	const [pipelines, setPipelines] = useState<PipelineRow[]>([]);
	const [installations, setInstallations] = useState<KubernetesInstallation[]>([]);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(true);
	const [openPipeline, setOpenPipeline] = useState<string>();
	const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string }>();
	const { resetGraph } = useGraphFlow();

	const closeDetails = () => {
		setOpenPipeline(undefined);
		resetGraph();
	};
	const handleDeleted = (id: string) => {
		setPipelines(current => current.filter(pipeline => String(pipeline.id) !== id));
		setInstallations(current =>
			current.filter(installation => String(installation.pipeline_id) !== id),
		);
		if (openPipeline === id) closeDetails();
	};
	useEffect(() => {
		let active = true;
		let pending = false;
		let refreshRequested = false;
		const refresh = async (invalidatePending = false) => {
			if (pending) {
				if (invalidatePending) refreshRequested = true;
				return;
			}
			pending = true;
			try {
				const [pipelines, installations] = await Promise.all([
					pipelineServices.getAllPipelines(),
					kubernetesService.listInstallations(),
				]);
				if (active && !refreshRequested) {
					setPipelines(pipelines ?? []);
					setInstallations(installations ?? []);
					setError("");
				}
			} catch {
				if (active && !refreshRequested)
					setError(
						"Could not refresh pipeline status. Retrying every 10 seconds; shown data may be stale.",
					);
			} finally {
				pending = false;
				if (active && refreshRequested) {
					refreshRequested = false;
					void refresh();
				} else if (active) setLoading(false);
			}
		};
		const handleUpdated = () => void refresh(true);
		void refresh();
		const timer = window.setInterval(() => void refresh(), 10_000);
		window.addEventListener("pipelines-updated", handleUpdated);
		return () => {
			active = false;
			window.clearInterval(timer);
			window.removeEventListener("pipelines-updated", handleUpdated);
		};
	}, []);

	const fleetFor = (id: string) =>
		installations.filter(installation => String(installation.pipeline_id) === id);
	const openName = pipelines.find(pipeline => String(pipeline.id) === openPipeline)?.name ?? "";
	const openIsKubernetes = !!openPipeline && fleetFor(openPipeline).length > 0;

	return (
		<div className="space-y-3">
			{error && (
				<p role="alert" className="text-sm text-amber-800">
					{error}
				</p>
			)}
			{loading && (
				<p role="status" className="text-sm text-gray-500">
					Loading pipelines...
				</p>
			)}
			{!loading && !pipelines.length && !error && (
				<div className="space-y-2 py-12 text-center">
					<h2 className="text-xl font-semibold">Create your first pipeline</h2>
					<p className="text-gray-600">
						Install Kubernetes collectors or connect a VM collector to start routing telemetry.
					</p>
				</div>
			)}
			{!!pipelines.length && (
				<TableContainer component={Paper} variant="outlined">
					<Table>
						<caption>Pipeline and collector status refreshes every 10 seconds.</caption>
						<TableHead>
							<TableRow sx={{ backgroundColor: "#f5f5f5" }}>
								<TableCell>Name</TableCell>
								<TableCell>Environment</TableCell>
								<TableCell>Collectors</TableCell>
								<TableCell>Configuration rollout</TableCell>
								<TableCell>Traffic</TableCell>
								<TableCell>Updated</TableCell>
								<TableCell align="right">Actions</TableCell>
							</TableRow>
						</TableHead>
						<TableBody>
							{pipelines.map(pipeline => {
								const id = String(pipeline.id);
								const fleet = fleetFor(id);
								const counts = summarizeInstallations(fleet);
								return (
									<TableRow
										key={id}
										hover
										sx={{ cursor: "pointer" }}
										onClick={() => setOpenPipeline(id)}>
										<TableCell>
											<Button sx={{ textTransform: "none", p: 0 }}>{pipeline.name}</Button>
										</TableCell>
										<TableCell>{fleet.length ? "Kubernetes" : "VM"}</TableCell>
										<TableCell>
											{fleet.length
												? counts.total
													? `${counts.connected}/${counts.total} connected`
													: "Waiting for enrollment"
												: `${pipeline.agents} enrolled`}
										</TableCell>
										<TableCell>
											{fleet.length ? (
												<div className="space-y-1 text-xs">
													<p>
														{counts.applied} applied · {counts.pending} pending · {counts.failed}{" "}
														failed
													</p>
													{counts.disconnected > 0 && (
														<p className="text-red-700">{counts.disconnected} disconnected</p>
													)}
												</div>
											) : (
												"Direct configuration"
											)}
										</TableCell>
										<TableCell>
											{fleet.length
												? "See collector metrics"
												: `${pipeline.incoming_bytes} B in / ${pipeline.outgoing_bytes} B out`}
										</TableCell>
										<TableCell>
											{pipeline.updatedAt
												? new Date(pipeline.updatedAt * 1000).toLocaleString()
												: "Unavailable"}
										</TableCell>
										<TableCell align="right">
											<Button
												color="error"
												size="small"
												aria-label={`Delete pipeline ${pipeline.name}`}
												onClick={event => {
													event.stopPropagation();
													setDeleteTarget({ id, name: pipeline.name });
												}}>
												Delete
											</Button>
										</TableCell>
									</TableRow>
								);
							})}
						</TableBody>
					</Table>
				</TableContainer>
			)}

			<ViewPipelineDetails
				pipelineId={openIsKubernetes ? "" : (openPipeline ?? "")}
				name={openName}
				open={!!openPipeline && !openIsKubernetes}
				onClose={closeDetails}
				onDeleted={() => openPipeline && handleDeleted(openPipeline)}
			/>

			<Drawer
				anchor="right"
				open={openIsKubernetes}
				onClose={closeDetails}
				PaperProps={{ role: "dialog", "aria-label": openName, sx: { width: "75vw", p: 3 } }}>
				<IconButton
					onClick={closeDetails}
					aria-label="Close"
					sx={{ position: "absolute", top: 8, right: 8, zIndex: 10 }}>
					<CloseIcon />
				</IconButton>
				{openPipeline && openIsKubernetes && (
					<KubernetesPipelineDetails
						key={openPipeline}
						pipelineId={openPipeline}
						name={openName}
						onDeleted={() => handleDeleted(openPipeline)}
					/>
				)}
			</Drawer>

			{deleteTarget && (
				<DeletePipelineDialog
					key={deleteTarget.id}
					open
					onClose={() => setDeleteTarget(undefined)}
					pipelineId={deleteTarget.id}
					pipelineName={deleteTarget.name}
					onDeleted={() => handleDeleted(deleteTarget.id)}
				/>
			)}
		</div>
	);
};

export default PipelineTable;
