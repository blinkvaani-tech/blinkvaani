import os
from pathlib import Path

import dlib

model = Path(os.environ.get('BLINKVAANI_LANDMARK_MODEL',Path(__file__).resolve().parent / 'shape_predictor_68_face_landmarks.dat'))
predictor = dlib.shape_predictor(str(model))
print('Model loaded successfully!')
print(f'Model size: {model.stat().st_size / 1_000_000:.2f} MB')
