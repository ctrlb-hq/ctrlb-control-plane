import { Boxes, Loader2 } from "lucide-react";
import { useEffect, useState, useCallback } from "react";
import pipelineServices from "@/services/pipeline";
import { PipelineOverviewInterface } from "@/types/pipeline.types";
import "reactflow/dist/style.css";
import PipelinYAML from "./YamlViewer";
import PipelineOverview from "./PipelineOverview";
import { useGlobalSnackbar } from "@/context/useGlobalSnackbar";
import DeletePipelineDialog from "./DeletePipelineDialog";
import { IconButton, Button, Drawer, Typography, Box, Tabs, Tab } from "@mui/material";
import { useNavigate } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";

interface ViewPipelineDetailsProps {
	pipelineId: string;
	name: string;
	open: boolean;
	onClose: () => void;
	onDeleted: () => void;
}

const MIN_WIDTH = 800;
const MAX_WIDTH = 1200;

const ViewPipelineDetails = ({
	pipelineId,
	name,
	open,
	onClose,
	onDeleted,
}: ViewPipelineDetailsProps) => {
	const [overviewLoading, setOverviewLoading] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [width, setWidth] = useState(900);
	const [pipelineOverviewData, setPipelineOverviewData] =
		useState<PipelineOverviewInterface>();
	const [tabs, setTabs] = useState<string>("overview");
	const { showSnackbar } = useGlobalSnackbar();
	const navigate = useNavigate();

	const handleGetPipelineOverview = useCallback(async () => {
		try {
			setOverviewLoading(true);
			const response = await pipelineServices.getPipelineOverviewById(pipelineId);
			setPipelineOverviewData(response);
			localStorage.setItem("agentType", response.type);
		} catch (error) {
			console.error("Error fetching pipeline overview:", error);
			showSnackbar("Failed to fetch pipeline overview", "error");
		}
		finally {
			setOverviewLoading(false);
		}
	}, [pipelineId, showSnackbar]);

	// Listeners are created per drag so removal gets the same functions after re-renders.
	const startResize = () => {
		const resize = (e: MouseEvent) => {
			const newWidth = window.innerWidth - e.clientX;
			if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
				setWidth(newWidth);
			}
		};
		const stopResize = () => {
			document.removeEventListener("mousemove", resize);
			document.removeEventListener("mouseup", stopResize);
		};
		document.addEventListener("mousemove", resize);
		document.addEventListener("mouseup", stopResize);
	};

	useEffect(() => {
		if (!open) {
			setPipelineOverviewData(undefined);
			setTabs("overview");
			localStorage.removeItem("agentType");
			return;
		}

		if (pipelineId) {
			handleGetPipelineOverview();
		}
	}, [open, pipelineId, handleGetPipelineOverview]);

	return (
		<>
			<Drawer
				anchor="right"
				open={open}
				onClose={onClose}
				PaperProps={{
				role: "dialog",
				"aria-label": pipelineOverviewData?.name ?? name,
				sx: {
					width,
					display: "flex",
					flexDirection: "row",
				},
				}}
			>
				{/* Drag Handle */}
				<div
					onMouseDown={startResize}
					style={{
						width: 10,
						display: "flex",
						alignItems: "center",
						justifyContent: "center",
						cursor: "col-resize",
					}}
				>
					<div
						style={{
						width: 4,
						height: 48,
						borderRadius: 2,
						backgroundColor: "#93c5fd",
						}}
					/>
				</div>
				{/* Content */}
				<div className="flex flex-col w-full overflow-hidden">
				{/* Header */}
					<div className="relative flex justify-between items-center pr-10 py-2 border-b">
						<div className="flex gap-2 items-center">
						<Boxes size={28} />
						<Typography variant="h6">{pipelineOverviewData?.name ?? name}</Typography>
						</div>
						<div className="flex gap-2">
						<Button
							variant="contained"
							color="primary"
							onClick={() => {
								navigate(`/pipelines/${pipelineId}/edit`, {
									state: { pipelineName: pipelineOverviewData?.name },
								});
							}}
							sx={{ textTransform: "none" }}
						>
							View / Edit Pipeline
						</Button>
						<Button
							variant="contained"
							color="error"
							onClick={() => setDeleteOpen(true)}
						>
							Delete Pipeline
						</Button>
						</div>
						<IconButton
							size="small"
							aria-label="Close"
							onClick={onClose}
							sx={{
								position: "absolute",
								top: 3,
								right: 3,
								width: 28,
								height: 28,
								borderRadius: "7px",
								color: "grey.600",
								padding: 0,
								"&:hover": {
								backgroundColor: "error.main",
								color: "#fff",
								},
							}}
						>
							<CloseIcon fontSize="small" />
						</IconButton>
					</div>
					{/* Tabs */}
					<Box sx={{ borderBottom: 1, borderColor: "divider" }}>
						<Tabs
							value={tabs}
							onChange={(_, newValue) => setTabs(newValue)}
							textColor="primary"
							indicatorColor="primary"
						>
							<Tab label="Overview" value="overview" />
							<Tab label="YAML" value="yaml" />
						</Tabs>
					</Box>
					{/* Body */}
					<div className="flex-1 overflow-auto p-4">
						{overviewLoading ? (
							<div className="flex justify-center items-center h-[200px]">
								<Loader2 className="h-8 w-8 animate-spin text-gray-500" />
							</div>
						) : (
							<>
								{tabs === "overview" && pipelineOverviewData && (
									<PipelineOverview
										pipelineOverviewData={pipelineOverviewData}
										onRefresh={handleGetPipelineOverview}
									/>
								)}
								{tabs === "yaml" && (
									<PipelinYAML jsonforms={pipelineOverviewData?.config} />
								)}
							</>
						)}
					</div>
				</div>
				<DeletePipelineDialog
					open={deleteOpen}
					onClose={() => setDeleteOpen(false)}
					onDeleted={onDeleted}
					pipelineId={pipelineId}
					pipelineName={pipelineOverviewData?.name ?? name}
				/>
			</Drawer>
		</>
	);
};

export default ViewPipelineDetails;
