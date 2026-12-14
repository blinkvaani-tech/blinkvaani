# BlinkVaani system diagrams

## 1. Use case diagram

The subject is the local BlinkVaani application. Each link identifies a role that can initiate an action.

```mermaid
flowchart LR
  Guest([Guest]) --- Compose([Calibrate and compose])
  User([User]) --- Compose
  User --- Save([Save private message])
  User --- Share([Choose caregiver and confirm delivery])
  Care([Caregiver]) --- Accept([Accept link and acknowledge request])
  Research([Research observer]) --- Trial([Record agreed trial])
  Admin([Administrator]) --- Manage([Manage accounts and inspect model runs])
```

## 2. System architecture

The dashed boundary identifies the camera laptop. The browser receives a preview through a local connection.

```mermaid
flowchart TB
  subgraph Local["Camera laptop"]
  Cam[Webcam] --> Vision[OpenCV and Dlib]
  Vision --> Engine[Eye event state machine]
  Engine -->|Local WebSocket| UI[React studio]
  UI -->|Confirmed speech| Voice[Installed voice]
  UI -->|HTTP actions| API[FastAPI]
  API --> DB[(SQLite)]
  end
  Care[Authorized caregiver browser] -->|Configured network path or local session| API
```

## 3. Processing block diagram

A command closure takes the selection path. Only a dot or dash in compose mode extends the Morse buffer.

```mermaid
flowchart LR
  F[Frame] --> L[Landmarks] --> E[Eye ratios] --> T[Timed closure]
  T --> C{Event class}
  C -->|Short or long| M[Morse symbol]
  C -->|Command| S[Switch mode]
  C -->|Natural or uncertain| W[Wait]
```

## 4. DFD level 0

The context diagram shows the external participants and the information they exchange.

```mermaid
flowchart LR
  U[Communicator] -->|Eye motion and choices| B((BlinkVaani))
  B -->|Decoded message and feedback| U
  B -->|Selected delivery| C[Caregiver]
  C -->|Acknowledgment| B
  A[Administrator] -->|Operations| B
  B -->|Aggregate activity| A
  O[Study observer] -->|Consent and trial condition| B
  B -->|Trial measurements| O
```

## 5. DFD level 1

The camera and composition paths can work separately from authenticated storage.

```mermaid
flowchart TB
  U[Communicator] --> P1((1. Track eyes))
  P1 -->|Closure events| P2((2. Compose))
  P2 -->|Confirmed save| P3((3. Manage records))
  P3 --> H[(Private history)]
  P2 -->|Confirmed share| P4((4. Deliver))
  L[(Accepted links)] --> P4
  P4 --> D[(Deliveries)]
  D --> C[Caregiver]
  P1 --> P5((5. Measure trial))
  P2 --> P5
  P5 --> R[Research export]
```

## 6. DFD level 2

This decomposition of process 1 traces a frame through a tracking failure or a recognized closure.

```mermaid
flowchart LR
  I[Camera frame] --> D((1.1 Detect face))
  D --> V{Usable tracking}
  V -->|No| R[Reset pending closure]
  V -->|Yes| P((1.2 Locate eye points))
  P --> E((1.3 Compute EAR))
  E --> S((1.4 Accumulate closure))
  C[(Calibration)] --> S
  S -->|Reopening| B((1.5 Classify event))
  M[(Optional model)] --> B
  B --> A[Studio event]
```

## 7. UML class diagram

Camera, Calibration and EyeEvents are Python classes. Functions and browser components are omitted for clarity.

```mermaid
classDiagram
  class Camera {
    +frame()
  }
  class Calibration {
    +closed
    +short
    +long
    +command
    +gap
    +word
    +parse(values)
  }
  class EyeEvents {
    +armed
    +start
    +reset()
    +update(eye, now)
  }
  Camera *-- EyeEvents
  EyeEvents --> Calibration
```

## 8. Sequence diagram

The server verifies the relationship again when it receives the confirmed delivery.

```mermaid
sequenceDiagram
  actor U as User
  participant UI as Studio
  participant A as API
  participant DB as SQLite
  actor C as Caregiver
  U->>UI: Choose assistance and recipient
  UI-->>U: Confirm or cancel
  U->>UI: Confirm
  UI->>A: Send request
  A->>DB: Check active recipient and accepted link
  DB-->>A: Authorized
  A->>DB: Insert delivery
  C->>A: Read pending requests
  C->>A: Acknowledge selected request
  U->>A: Read notifications
  A-->>U: Acknowledged
```

## 9. Activity diagram

The user decides whether a completed draft is private, spoken or shared.

```mermaid
flowchart TD
  S([Start]) --> Cal[Choose calibration]
  Cal --> Seq[Enter Morse]
  Seq --> Check{Correct draft}
  Check -->|No| Edit[Edit or re-enter]
  Edit --> Check
  Check -->|Yes| Act{Choose action}
  Act --> Voice[Speak]
  Act --> Save[Save privately]
  Act --> Confirm{Confirm recipient}
  Confirm -->|Yes| Share[Send delivery]
  Confirm -->|Cancel| Check
  Share --> End([Finish])
  Voice --> End
  Save --> End
```

## 10. State diagram

A missing observation or a stale frame interval clears the incomplete closure. A subsequent open observation arms input again.

```mermaid
stateDiagram-v2
  [*] --> Unarmed
  Unarmed --> Armed: open observation
  Armed --> Closing: below threshold
  Closing --> Closing: still closed
  Closing --> Armed: reopen and emit one event
  Closing --> Unarmed: tracking loss or stale interval
  Armed --> Unarmed: tracking loss
```

## 11. Entity relationship diagram

The owner and caregiver together identify a link. The delivery foreign key references that same pair.

```mermaid
erDiagram
  ACCOUNTS ||--o{ SESSIONS : authenticates
  ACCOUNTS ||--o{ CODES : verifies
  ACCOUNTS ||--o{ MESSAGES : saves
  ACCOUNTS ||--o{ PRACTICE : completes
  ACCOUNTS ||--o{ COMMUNICATION_SESSIONS : starts
  ACCOUNTS ||--o{ RESEARCH_TRIALS : saves
  ACCOUNTS ||--o| GOOGLE_IDENTITIES : links
  ACCOUNTS ||--o{ LINKS : invites
  ACCOUNTS ||--o{ LINKS : accepts
  LINKS ||--o{ DELIVERIES : authorizes
```

## 12. Machine learning pipeline

The dotted line separates a software fixture from a consented study. Publish a model only with its measured evaluation and version.

```mermaid
flowchart TB
  Consent[Agreement and participant code] --> Samples[Prompted and spontaneous closures]
  Samples --> Features[Labelled numerical features]
  Features --> Check[Validate schema and labels]
  Check --> Split[Group by participant]
  Split --> Train[Fit candidate classifiers]
  Split --> Hold[Held-out group]
  Train --> Eval[Compare predictions with labels]
  Hold --> Eval
  Rules[Personal timing rules] --> Eval
  Eval --> Record[Version and evaluation record]
  Fixture[Synthetic fixture] -.-> Test[Pipeline software test]
```

## 13. Application navigation

Account role determines the authenticated workspace. The research path is also reachable from a local guest session.

```mermaid
flowchart LR
  H[Home] --> G[Guest demo]
  H --> A[Register or sign in]
  G --> Cal[Calibration]
  G --> Studio[Communication studio]
  G --> Trials[Field trials]
  A --> U[User dashboard]
  A --> C[Caregiver dashboard]
  A --> Admin[Administrator dashboard]
  U --> Studio
  U --> History[History and notifications]
  C --> Inbox[Connections and deliveries]
  Admin --> Ops[Accounts, models and reports]
```
