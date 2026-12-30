import { useState } from "react";
import { Drawer } from "@mui/material";
import { useGraphFlow } from "@/context/useGraphFlowContext";
import EditPipelinePage from "@/pages/Main/EditPipelinePage";
import DiscardDialog from "./DiscardDialog";

// A Drawer (not a Dialog) so the editor's own side panels stack above it.
export default function KubernetesEditorDrawer({
	pipelineId,
	name,
	initialEditMode,
	onClose,
}: {
	pipelineId: string;
	name: string;
	initialEditMode?: boolean;
	onClose: () => void;
}) {
	const { changesLog, clearChangesLog } = useGraphFlow();
	const [discarding, setDiscarding] = useState(false);
	const requestClose = () => {
		if (changesLog.length) setDiscarding(true);
		else onClose();
	};

	return (
		<>
			<Drawer
				anchor="right"
				open
				onClose={requestClose}
				PaperProps={{ role: "dialog", "aria-label": "Edit pipeline", sx: { width: "100vw" } }}>
				<EditPipelinePage
					kubernetes={{
						pipelineId,
						name,
						initialEditMode,
						onClose: requestClose,
						onDeployed: onClose,
					}}
				/>
			</Drawer>
			<DiscardDialog
				open={discarding}
				onKeep={() => setDiscarding(false)}
				onDiscard={() => {
					clearChangesLog();
					onClose();
				}}
			/>
		</>
	);
}
