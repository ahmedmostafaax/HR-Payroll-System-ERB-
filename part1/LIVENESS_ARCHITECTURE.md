# Anti-Spoofing & Liveness Architecture Specification

## 1. Security Disclosure (V1 Implementation)

> [!WARNING]
> **V1 Anti-Spoofing Disclosure**:
> The current V1 implementation performs **Face Verification** (Euclidean feature distance comparison between 128-d descriptors).
> **Face verification alone DOES NOT provide anti-spoofing or presentation attack detection (PAD).**
> A static photo attack (e.g. holding a printed photograph or displaying a high-resolution photo on a smartphone/tablet) may pass V1 face feature matching if the features match the enrolled employee reference vector.

---

## 2. Pluggable V2 Architecture Design

To support future anti-spoofing / presentation attack detection without refactoring existing backend routes or database schemas, the microservice architecture includes a pluggable **Liveness Pipeline Interface**:

```
                              +-------------------------+
                              |   Selfie Upload File    |
                              +------------+------------+
                                           |
                                           v
                              +------------+------------+
                              |   Face Verification     |
                              |   (Euclidean Distance)  |
                              +------------+------------+
                                           |
                                           v
                              +------------+------------+
                              |  Liveness Evaluator     |
                              |  (Pluggable Module)     |
                              +------------+------------+
                                           |
                   +-----------------------+-----------------------+
                   | (V1 Mode: Passive)                            | (V2 Pluggable Plugin)
                   v                                               v
     +---------------------------+                   +---------------------------+
     |  "liveness_enabled": false|                   |  Passive ML Anti-Spoofing |
     |  "is_live": true          |                   |  (MiniFASNet / Silent-Face)|
     +---------------------------+                   |  OR Active Challenge      |
                                                     |  (Blink / Head Turn)      |
                                                     +---------------------------+
```

---

## 3. How to Enable V2 Liveness Detection

1. **Environment Flag**:
   Set `ENABLE_LIVENESS_CHECK=true` in `face-service/.env`.

2. **Plug-in ML Model or Active Challenge**:
   Replace `evaluate_liveness_v2_stub(image_np)` in `face-service/main.py` with an inference call to a passive anti-spoofing model (such as `MiniFASNetV2` or `Silent-Face-Anti-Spoofing`) or active eye blink/head movement challenge tracker.

3. **Backend & DB Consistency**:
   The response format `{ "liveness": { "liveness_enabled": true, "is_live": boolean, "liveness_score": float } }` is already integrated into `FaceService` and requires zero changes to the Express Node.js API layer.
