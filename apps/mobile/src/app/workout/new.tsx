import { router } from 'expo-router';

import { useSaveWorkout } from '@/api/queries';
import { showError } from '@/ui/dialogs';
import { WorkoutForm } from '@/ui/WorkoutForm';

export default function NewWorkout() {
  const save = useSaveWorkout(null);
  return (
    <WorkoutForm
      busy={save.isPending}
      onSave={(request) => save.mutate(request, { onSuccess: () => router.back(), onError: showError })}
    />
  );
}
