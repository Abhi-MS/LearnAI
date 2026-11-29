# LearnAI: hybrid learning companion

## Project description

LearnAI helps curious learners turn a goal into a personal learning plan, follow questions with an AI tutor, resume from saved topic notes, and check progress with validated quizzes. It adapts the learning path to the individual rather than requiring a fixed course.

Learning-plan creation and rolling topic-note creation call Firebase AI Logic from the browser using single-turn hybrid inference. They prefer on-device Gemini Nano and fall back to cloud Gemini when the device model is unavailable. When hybrid generation fails or context is too large, the existing server Gemini pipeline generates the result. The UI identifies the inference source for successful saves. Firebase App Check protects access to Firebase AI Logic, and the server validates results before saving.

The existing server-side Gemini pipeline powers conversational tutoring, quiz assessment, and fallback plan and note generation. Quiz results pass independent validation before changing progress; client-side hybrid generation does not grade or promote learners. Tutoring remains cloud-based, and all generated notes are saved to the account, so the entire learning workflow is not local.

## What I built during the submission period (since Nov 11, 2026)

The first-parent Git history records contextual Socratic tutoring and diagram retrieval (`cc276bb`, `1141dce`), rolling notes and resume context (`4e7bee6`), validated assessments and evidence-based progress (`a988ad5`), guest login (`d70d781`), guest lifecycle improvements (`5b96bbd`), and retry/error feedback improvements (`3fba23b`). Hybrid plan and note generation, App Check, and inference-source status are the new changes on the hackathon branch. Commit and deploy those changes before submitting; their commit date is not yet established.

## Existing-app disclosure

Before November 11, LearnAI already helped users explore a subject with an AI tutor, generate personalized starter categories and topics, add their own topics, and maintain separate explorations. The hackathon work extends that existing learning companion; it did not create the original app from scratch.

## Three-minute demo video script

- **0:00–0:25 — Problem and existing value:** Introduce LearnAI as a personal learning companion that turns curiosity into a learning plan and an adaptive tutor.
- **0:25–0:55 — Create a plan:** Continue as a guest and create an exploration. Show its generation source and the resulting categories.
- **0:55–1:35 — Hybrid on-device:** On a configured Chrome desktop with Gemini Nano available, open a topic, ask a follow-up, and close the tutor. Point out the **On-device (Gemini Nano)** status and reopen the saved note. If the status says Cloud, wait for the model download and retry with another conversation; do not claim on-device inference without seeing the status.
- **1:35–2:00 — Cloud fallback and privacy:** Show the disclosure and demonstrate **Cloud (Firebase)** on a browser without the device model. Explain that prompts may be sent to cloud Gemini and that a failed hybrid request falls back to server generation. App Check protects Firebase AI Logic.
- **2:00–2:35 — Accuracy-critical path:** Open the optional quiz and explain that server-side Gemini grading is independently validated before progress changes; hybrid generation never grades the quiz.
- **2:35–3:00 — Wrap-up:** Recap the existing app and the submission-period additions, the on-device/cloud split, and the benefit of a consistent experience across supported devices.

Demo: https://learn-ai-silk.vercel.app/ (hybrid feature available only after deployment and Firebase setup). Setup and test instructions are in [README.md](README.md).
