import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';

import { useDeleteWorkout, useSaveWorkout, workoutQuery } from '@/api/queries';
import { Placeholder } from '@/ui/components';
import { confirm, showError } from '@/ui/dialogs';
import { WorkoutForm } from '@/ui/WorkoutForm';

export default function EditWorkout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, isPending, refetch } = useQuery(workoutQuery(id));
  const save = useSaveWorkout(id);
  const remove = useDeleteWorkout();

  if (!data) {
    return <Placeholder loading={isPending} error={error} onRetry={refetch} />;
  }

  return (
    <WorkoutForm
      workout={data}
      busy={save.isPending || remove.isPending}
      onSave={(request) => save.mutate(request, { onSuccess: () => router.back(), onError: showError })}
      onDelete={() =>
        confirm('Delete this workout?', 'Your logged history stays.', 'Delete', () =>
          remove.mutate(id, { onSuccess: () => router.back(), onError: showError }),
        )
      }
    />
  );
}
