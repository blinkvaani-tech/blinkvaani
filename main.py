"""Detect 68 facial landmarks in an image or a local webcam stream."""
import argparse
import csv
import os
from pathlib import Path

import cv2
import dlib

ROOT = Path(__file__).resolve().parent
MODEL = Path(os.environ.get('BLINKVAANI_LANDMARK_MODEL', ROOT / 'shape_predictor_68_face_landmarks.dat'))
OUTPUT = ROOT / 'outputs'
REGIONS = [(0, 17, 'Jawline'), (17, 22, 'Right eyebrow'),
           (22, 27, 'Left eyebrow'), (27, 36, 'Nose'),
           (36, 42, 'Right eye'), (42, 48, 'Left eye'), (48, 68, 'Mouth')]

def detect(frame, detector, predictor, upsample=0):
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    annotated, numbered = frame.copy(), frame.copy()
    rows = []
    faces = detector(gray, upsample)
    for face_id, face in enumerate(faces, 1):
        shape = predictor(gray, face)
        cv2.rectangle(annotated, (face.left(), face.top()),
                      (face.right(), face.bottom()), (255, 180, 0), 2)
        for i in range(shape.num_parts):
            x, y = shape.part(i).x, shape.part(i).y
            region = next(name for start, end, name in REGIONS if start <= i < end)
            rows.append((face_id, i + 1, region, x, y))
            for img in (annotated, numbered):
                cv2.circle(img, (x, y), 2, (0, 255, 0), -1)
            cv2.putText(numbered, str(i + 1), (x + 2, y - 2),
                        cv2.FONT_HERSHEY_SIMPLEX, .3, (0, 255, 255), 1, cv2.LINE_AA)
    return annotated, numbered, rows

def save_results(annotated, numbered, rows):
    OUTPUT.mkdir(exist_ok=True)
    for name, image in [('facial_landmarks.jpg', annotated), ('numbered_landmarks.jpg', numbered)]:
        if not cv2.imwrite(str(OUTPUT / name), image):
            raise OSError(f'Could not save {name}')
    with (OUTPUT / 'facial_landmarks.csv').open('w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['face_id', 'landmark', 'region', 'x', 'y'])
        writer.writerows(rows)
    print(f'Faces: {len(rows) // 68}; landmarks: {len(rows)}; saved to {OUTPUT}')

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--image', type=Path, help='Path to an image')
    mode.add_argument('--webcam', action='store_true', help='Use local webcam')
    parser.add_argument('--camera', type=int, default=0, help='Webcam device index')
    parser.add_argument('--show', action='store_true', help='Display image result in a window')
    args = parser.parse_args()
    if not MODEL.is_file():
        raise SystemExit(f'Model missing: {MODEL}')
    detector = dlib.get_frontal_face_detector()
    predictor = dlib.shape_predictor(str(MODEL))
    print('Model loaded successfully!')
    if args.webcam:
        cap = cv2.VideoCapture(args.camera)
        if not cap.isOpened():
            cap.release()
            raise SystemExit('Cannot open camera. Check camera permissions or try --camera 1.')
        print('Q or Esc: quit. S: save current frame and landmarks.')
        try:
            while True:
                ok, frame = cap.read()
                if not ok:
                    print('Could not read a camera frame.')
                    break
                annotated, numbered, rows = detect(frame, detector, predictor)
                cv2.putText(annotated, f'Faces: {len(rows)//68} | Q: quit | S: save',
                            (10, 25), cv2.FONT_HERSHEY_SIMPLEX, .55, (0, 255, 0), 1)
                cv2.imshow('Dlib facial landmarks', annotated)
                key = cv2.waitKey(1) & 0xff
                if key in (ord('q'), 27):
                    break
                if key == ord('s'):
                    save_results(annotated, numbered, rows)
        finally:
            cap.release()
            cv2.destroyAllWindows()
    else:
        path = args.image or ROOT / 'sample' / 'astronaut.jpg'
        frame = cv2.imread(str(path))
        if frame is None:
            raise SystemExit(f'Cannot read image: {path}')
        annotated, numbered, rows = detect(frame, detector, predictor, upsample=1)
        save_results(annotated, numbered, rows)
        if not rows:
            print('No face detected. Try a clear front-facing photo.')
        if args.show:
            cv2.imshow('Facial landmarks', annotated)
            cv2.waitKey(0)
            cv2.destroyAllWindows()

if __name__ == '__main__':
    main()
