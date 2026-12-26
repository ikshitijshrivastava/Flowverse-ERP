# FlowVerse ERP Master v6.0.0 — Account Setup, Forgot Password & Change Password in Both Consoles

## Added in v6.0.0
- **Vendor Console (`/vendor/`)**:
  - Added **Create Account** tab next to Sign In for smooth first-time Super Admin onboarding (still protected by one-time `flowverse_meta/bootstrap` & `flowverse_admins/{uid}` zero-trust rules).
  - Added **Forgot Password?** button right on the Vendor Sign-In screen.
  - Added **🔑 Change Password** button in the top bar AND under **👥 Team & Backup → My Admin Account Security**, opening a secure re-authenticated password update modal (`reauthenticateWithCredential` + `updatePassword`) with audit logging.
  - Added Show/Hide Password (`👁`) buttons on all password fields for tablet keyboards.
- **Customer Console (`/`)**:
  - Added **🔑 Change Password** button in the top bar AND under **🏢 Business Profile & Safety**, with secure current-password verification and an in-modal **Forgot current password? Send Reset Email** fallback.
  - Kept **Forgot Password?** on the Customer Sign-In screen with clearer guidance and Inbox/Spam hints.
  - Added Show/Hide Password (`👁`) buttons on Sign-In, Registration, and Change Password forms.
- **Friendly Auth Errors & Automated Verification**:
  - Shared `friendlyAuthError()` replaces cryptic Firebase error codes (`auth/invalid-credential`, etc.) with clear next steps.
  - Upgraded `scripts/verify-flowverse.mjs` to verify Forgot Password and Change Password handlers in both consoles on every CI/CD run.
