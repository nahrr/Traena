insert into exercises (id, name, muscle_group)
select gen_random_uuid(), name, muscle_group
from (values
    ('Bench Press', 'Chest'), ('Incline Bench Press', 'Chest'), ('Dumbbell Bench Press', 'Chest'),
    ('Chest Fly', 'Chest'), ('Push-up', 'Chest'), ('Dip', 'Chest'),
    ('Deadlift', 'Back'), ('Barbell Row', 'Back'), ('Dumbbell Row', 'Back'), ('Seated Cable Row', 'Back'),
    ('Lat Pulldown', 'Back'), ('Pull-up', 'Back'), ('Chin-up', 'Back'),
    ('Overhead Press', 'Shoulders'), ('Dumbbell Shoulder Press', 'Shoulders'),
    ('Lateral Raise', 'Shoulders'), ('Rear Delt Fly', 'Shoulders'), ('Face Pull', 'Shoulders'),
    ('Barbell Curl', 'Arms'), ('Dumbbell Curl', 'Arms'), ('Hammer Curl', 'Arms'),
    ('Triceps Pushdown', 'Arms'), ('Skull Crusher', 'Arms'),
    ('Back Squat', 'Legs'), ('Front Squat', 'Legs'), ('Leg Press', 'Legs'), ('Romanian Deadlift', 'Legs'),
    ('Bulgarian Split Squat', 'Legs'), ('Lunge', 'Legs'), ('Leg Extension', 'Legs'), ('Leg Curl', 'Legs'),
    ('Hip Thrust', 'Legs'), ('Calf Raise', 'Legs'),
    ('Hanging Leg Raise', 'Core'), ('Cable Crunch', 'Core'), ('Ab Wheel Rollout', 'Core'),
    ('Kettlebell Swing', 'FullBody'), ('Clean and Press', 'FullBody')
) as catalogue (name, muscle_group);
