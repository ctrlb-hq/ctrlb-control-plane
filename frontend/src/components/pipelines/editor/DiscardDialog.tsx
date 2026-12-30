import {
	Button,
	Dialog,
	DialogActions,
	DialogContent,
	DialogContentText,
	DialogTitle,
} from "@mui/material";

export default function DiscardDialog({
	open,
	onKeep,
	onDiscard,
}: {
	open: boolean;
	onKeep: () => void;
	onDiscard: () => void;
}) {
	return (
		<Dialog open={open} onClose={onKeep}>
			<DialogTitle>Discard configuration edits?</DialogTitle>
			<DialogContent>
				<DialogContentText>
					Your saved configuration remains in place. Unsaved edits will be lost.
				</DialogContentText>
			</DialogContent>
			<DialogActions>
				<Button onClick={onKeep}>Keep editing</Button>
				<Button onClick={onDiscard}>Discard edits</Button>
			</DialogActions>
		</Dialog>
	);
}
