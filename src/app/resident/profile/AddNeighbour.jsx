import { toast } from 'sonner';

export function AddNeighbour({ onSave, onDone }) {
  async function addManually() {
    const name = window.prompt('Neighbour ka naam:')?.trim();
    if (!name) return;
    const phone = window.prompt('Neighbour ka phone number:')?.trim();
    if (!phone) return;
    const address = window.prompt('Address (optional):')?.trim() || undefined;

    try {
      if (!onSave) throw new Error('Could not connect to save the neighbour.');
      await onSave({ name, phone, address });
      toast.success('Neighbour database mein save ho gaya');
      onDone?.();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not save neighbour');
    }
  }

  return (
    <button type="button" onClick={() => void addManually()} className="resident-profile-add-neighbour-manually-button">
      Add Neighbour Manually
    </button>
  );
}
