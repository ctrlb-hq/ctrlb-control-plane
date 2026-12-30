import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	refreshKubernetesStatus,
	useKubernetesInstallations,
} from "@/hooks/useKubernetesInstallations";
import { installationCommands } from "@/utils/kubernetes";
import KubernetesEditorDrawer from "../editor/KubernetesEditorDrawer";
import { InstallationStatus } from "./InstallationStatus";
import DeletePipelineDialog from "../overview/DeletePipelineDialog";

export default function KubernetesPipelineDetails({
	pipelineId,
	name,
	onDeleted,
}: {
	pipelineId: string;
	name: string;
	onDeleted: () => void;
}) {
	const { installations, error, loading, lastUpdated } = useKubernetesInstallations({ pipelineId });
	const [editing, setEditing] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	return (
		<div className="flex h-full flex-col gap-5 overflow-y-auto p-2">
			<div className="flex flex-wrap items-start justify-between gap-3 pr-8">
				<div>
					<h2 className="text-2xl font-semibold">{name}</h2>
					<p className="mt-1 text-sm text-gray-600">
						Kubernetes collector installations · Pipeline {pipelineId}
					</p>
				</div>
				<div className="flex flex-wrap gap-2">
					<Button variant="outline" onClick={refreshKubernetesStatus}>
						Refresh
					</Button>
					<Button onClick={() => setEditing(true)}>View/edit configuration</Button>
					<Button variant="destructive" onClick={() => setDeleteOpen(true)}>
						Delete Pipeline
					</Button>
				</div>
			</div>
			<p className="text-sm text-gray-600">
				Each collector applies changes independently and keeps its last working configuration if an
				update fails. Engine state reports the collector; confirm exported telemetry in CtrlB.
			</p>
			{error && (
				<p role="alert" className="rounded bg-amber-50 p-3 text-sm text-amber-800">
					{error}
				</p>
			)}
			{loading && !installations.length && (
				<p role="status" className="text-sm text-gray-500">
					Loading collector status...
				</p>
			)}
			{!loading && !error && !installations.length && (
				<p className="text-sm text-gray-500">
					No Kubernetes installations are assigned to this pipeline.
				</p>
			)}
			{installations.map(installation => {
				const commands = installationCommands(installation.id);
				return (
					<div key={installation.id} className="space-y-2">
						<InstallationStatus installation={installation} />
						<details className="rounded border p-3 text-sm">
							<summary className="cursor-pointer text-gray-600">
								Kubernetes rollout and uninstall commands
							</summary>
							<pre className="mt-3 overflow-auto rounded bg-gray-50 p-3">{commands.rollout}</pre>
							<p className="mt-3 text-gray-600">
								Uninstall only this installation's resources. The shared observability namespace is
								preserved.
							</p>
							<pre className="mt-2 overflow-auto rounded bg-gray-50 p-3">{commands.uninstall}</pre>
						</details>
					</div>
				);
			})}
			<p className="text-xs text-gray-500">
				Refreshes every 10 seconds.{" "}
				{lastUpdated
					? `Last refreshed ${new Date(lastUpdated).toLocaleString()}.`
					: "Waiting for status."}
			</p>
			{editing && (
				<KubernetesEditorDrawer
					pipelineId={pipelineId}
					name={name}
					onClose={() => setEditing(false)}
				/>
			)}
			<DeletePipelineDialog
				open={deleteOpen}
				onClose={() => setDeleteOpen(false)}
				pipelineId={pipelineId}
				pipelineName={name}
				onDeleted={onDeleted}
			/>
		</div>
	);
}
