# BlinkVaani AI

BlinkVaani converts deliberate eye closures into Morse text and speech. Open the [Windows launch and user guide](BLINKVAANI.md) for the communication studio, calibration, accounts, caregiver access and model training.

Double-click **start_project.bat** on Windows. It installs missing dependencies, starts BlinkVaani and opens the app in your browser. To shut down this copy, double-click **stop_project.bat** in the same folder.

The [project documentation](documentation/PROJECT.md) includes requirements, diagrams, experiment design and viva notes. The submission materials include the [report](documentation/BlinkSpeak-report.pdf), [presentation](documentation/BlinkSpeak-viva.pptx) and [demo video](documentation/BlinkSpeak-walkthrough.mp4).

## Final-year release

**Decoding of Morse Code from Eye Blinks Using Machine Learning**  
Savitribai Phule Pune University, 2026–2027. Bengare Bhagyashree, Chavan Bhumika and Jadhav Trupti. Guided by Prof. Dhumal S.N.

### Run a fresh extraction

1. Extract the full archive into a writable folder. Connect to the internet for the first installation. BlinkVaani supports 64-bit Python 3.13 on Windows. If it is missing, the installer tries Windows Package Manager. If that is unavailable, install official 64-bit Python 3.13 and run the launcher again.
2. For webcam input, place an authorized `shape_predictor_68_face_landmarks.dat` beside **start_project.bat** or in its immediately enclosing folder. For a predictor stored elsewhere, set `$env:BLINKVAANI_LANDMARK_MODEL = 'D:\models\shape_predictor_68_face_landmarks.dat'` to its actual path in PowerShell. Guest manual Morse works without a camera.
3. Double-click **start_project.bat**, or run `.\start_project.bat` from the PowerShell window where you set the predictor path. The launcher opens the local app at **http://127.0.0.1:8765**. It prints demonstration verification codes locally. Use SMTP for real email. The bundled interface runs offline after installation. Node.js is only needed to develop or test the frontend.
4. Double-click **stop_project.bat** in the same project folder to stop this copy. To install packages separately, use **setup.bat**. For the test suite, install Node.js with npm and Edge, configure the predictor path and run `.\.blinkvaani-env\Scripts\python.exe -m unittest discover -s tests -v`, `npm.cmd --prefix frontend run check`, `npm.cmd --prefix frontend run build`, and `node frontend/tests/workflows.cjs` (plus `research.cjs` and `locales.cjs`).

| Location | Contents |
|---|---|
| blinkvaani/ | FastAPI routes, local vision, Morse, classifier training, authorization, mail, research and database services |
| blinkvaani/migrations/ | Ordered schema changes preserving existing data |
| frontend/src/ and frontend/public/ | TypeScript and React source, localized UI, offline JavaScript and styles |
| tests/ and frontend/tests/ | Backend, migration, model, browser replay and accessibility checks |
| notebooks/ | Eight study notebooks from collection through prediction |
| documentation/ | Report, slides, diagrams, operator/developer guides, test record, speeches, viva and feature inventory |
| scripts/ | Source release packager |
| runtime/ | Local private database, model versions and backups, excluded from the ZIP |

Use `.\.blinkvaani-env\Scripts\python.exe -m blinkvaani.maintenance backup` (or the Admin Portal **Backup & restore** page) for a private SQLite snapshot. Stop the server and run `.\.blinkvaani-env\Scripts\python.exe -m blinkvaani.maintenance restore "path to trusted backup.sqlite3"` to restore. The operator must confirm restoration. The current database is backed up before replacement. Run `.\.blinkvaani-env\Scripts\python.exe -m blinkvaani.train` with paths to consented feature CSVs (or use Admin Portal **Model training**) to train a classifier. [Google account linking](documentation/GOOGLE-LOGIN.md) and [PostgreSQL setup](documentation/POSTGRESQL.md) are optional. [Release verification and limitations](documentation/FINAL-REPORT.md)

## Original Dlib 68 facial landmark project

This project uses the pre-trained Dlib model to detect faces and estimate 68 landmark coordinates. It supports images, local webcam video, and a Jupyter notebook. This workspace uses the supplied model. The distributable source archive uses the BLINKVAANI_LANDMARK_MODEL environment variable to locate an existing authorized copy. No GPU is needed.

## Optional Conda setup for the standalone landmark tools

1. Open the project folder in VS Code. The application itself uses the **Run a fresh extraction** instructions above.
2. Install Miniforge if you do not have Conda: https://conda-forge.org/download/ . Open Miniforge Prompt and navigate to the extracted project directory (use your actual path):

   ```bat
   cd /d "C:\Users\YourName\Downloads\Dlib_Local_Project"
   conda env create -f environment.yml
   conda activate dlib-local
   ```

3. Verify and run:

   ```bat
   python test_model.py
   python main.py
   python main.py --webcam
   ```

   In VS Code, select the `dlib-local` Python interpreter using Ctrl+Shift+P > Python: Select Interpreter. If using a new terminal, activate the environment again. If Conda is not recognized, use Miniforge Prompt.

### Alternative: pip

If you already have a working Dlib installation or prefer pip, use Python 3.11 in a clean virtual environment. Windows Dlib installation may require CMake and Microsoft Visual Studio Build Tools (Desktop development with C++). Conda is recommended to avoid building from source.

```bat
py -3.11 -m venv .venv
.venv\Scripts\activate.bat
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python test_model.py
```

Use Command Prompt for the above activation command. In PowerShell use `.venv\Scripts\Activate.ps1` if execution policy allows it. Internet is needed to install missing dependencies, not to run detection after installation. Do not mix pip and Conda setup in the same environment.

## Run the project

| Command | Result |
|---|---|
| `python main.py` | Process bundled sample image and save results |
| `python main.py --show` | Process sample and show a window |
| `python main.py --image "C:\path\face.jpg" --show` | Process your own photo |
| `python main.py --webcam` | Live webcam landmark detection |
| `python main.py --webcam --camera 1` | Use alternate webcam |
| `python -m notebook` | Open the study notebooks under `notebooks/`. The original workspace also has the legacy facial-landmark notebook. |

Webcam: press Q or Esc to exit; S saves the current frame and landmark CSV. The files are overwritten on each save. Windows camera permission must be enabled for desktop applications. Close other camera apps if necessary. Batch launchers work when started with an activated environment, or when the appropriate Python is on PATH.

## Output

`outputs/facial_landmarks.jpg` shows landmarks and face boxes; `outputs/numbered_landmarks.jpg` shows points numbered 1–68; `outputs/facial_landmarks.csv` contains face ID, landmark number, facial region and x/y pixel coordinates. The standalone script creates its outputs folder on first use. One detected face produces 68 rows (excluding header). Multiple faces produce 68 rows each. No face produces a header-only CSV.

## How it works

1. Load the pre-trained predictor and Dlib frontal face detector.
2. Convert the BGR image to grayscale with OpenCV.
3. Detect face bounding boxes; predict 68 coordinates per face.
4. Draw the points, optionally number them, and export coordinates.

This is landmark estimation, not identity recognition or diagnosis. Only process images or camera streams you have permission to use.

## Sources and usage notes

- Model: user-supplied `shape_predictor_68_face_landmarks.dat`. Dlib documentation: https://dlib.net/face_landmark_detection.py.html . The predictor was trained on iBUG 300-W data; Dlib notes that the dataset license excludes commercial use. Check the applicable rights before commercial use or redistribution.
- Sample: NASA astronaut photograph, provided by scikit-image's `data.astronaut()` (public-domain NASA image).
- The local legacy notebook is adapted from the supplied Kaggle notebook and stays in the original workspace.

## Verification

Dlib loaded the supplied model and detected eye landmarks in the sample image. The release verification covers Windows 11 setup, backend tests and headless Edge workflows. Physical-camera and audio acceptance remain open. [Verification record](documentation/VERIFICATION.md)
