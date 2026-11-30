# LearnAI: hybrid learning companion

## Project description

LearnAI helps curious learners turn a goal into a personal learning plan, follow questions with an AI tutor, resume from saved topic notes, and check progress with validated quizzes. It adapts the learning path to the individual rather than requiring a fixed course.

Learning-plan creation and rolling topic-note creation call Firebase AI Logic from the browser using single-turn hybrid inference. They prefer on-device Gemini Nano and fall back to cloud Gemini when the device model is unavailable. When hybrid generation fails or context is too large, the existing server Gemini pipeline generates the result. The UI identifies the inference source for successful saves. Firebase App Check protects access to Firebase AI Logic, and the server validates results before saving.

The existing server-side Gemini pipeline powers conversational tutoring, quiz assessment, and fallback plan and note generation. Quiz results pass independent validation before changing progress; client-side hybrid generation does not grade or promote learners. Tutoring remains cloud-based, and all generated notes are saved to the account, so the entire learning workflow is not local.

## What I built during the submission period (since Nov 11, 2026)

The first-parent Git history records diagram retrieval and context-aware topic recall (`1141dce`), rolling notes and resume context (`4e7bee6`), validated assessments and evidence-based progress (`a988ad5`), guest login (`d70d781`), guest lifecycle improvements (`5b96bbd`), and retry/error feedback improvements (`3fba23b`). Hybrid plan and note generation, App Check, and inference-source status were committed on the hackathon branch (`f3a047d`).

## Existing-app disclosure

The existing app already included contextual Socratic tutoring (`cc276bb`) and helped users explore a subject, generate personalized starter categories and topics, add their own topics, and maintain separate explorations. The hackathon work extends that existing learning companion; it did not create the original app from scratch.

Demo: https://learn-ai-silk.vercel.app/. Setup and test instructions are in [README.md](README.md).
