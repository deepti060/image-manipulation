# Project issue review

Review date: 2026-12-19
Scope: source code, project configuration, and static checks in this workspace. This is a code review, not a full browser-based end-to-end review.

## Confirmed issues

### 1. Build script is not portable to Windows PowerShell
- Location: `package.json:7`
- The `build` script chains Unix commands (`rm -rf`, `cp -R`) after Next.js. In this Windows PowerShell workspace, those commands are not valid portable npm script commands. The script may finish Next's export and then fail while preparing `dist`.
- Impact: production build/deployment artifact creation is platform-dependent and likely fails on Windows.
- Suggested fix: use a cross-platform Node script or a package such as `shx`, and validate that `out` exists before copying.

### 2. Authentication is only a browser-side mock
- Location: `src/store/authStore.ts:105-126,129-149`
- Sign-in accepts any email/password of at least four characters if the email is not already stored. Sign-up stores the password in plaintext in `localStorage`. There is no server-side identity verification or authorization boundary.
- Impact: accounts are not secure, credentials are exposed to scripts/extensions with page access, and sign-in does not verify account ownership. This must not be treated as production authentication.
- Suggested fix: use a server-backed authentication provider; do not persist raw passwords in browser storage.

### 3. Account sign-up silently succeeds when storage fails
- Location: `src/store/authStore.ts:142-149`
- If `localStorage.setItem` throws (for example, storage is disabled or full), the error is swallowed and the store still reports success and signs the user in. The account is then lost on reload, and subsequent sign-in cannot find it.
- Suggested fix: surface the storage failure or make account persistence a server operation.

### 4. Resize reports requested dimensions when canvas allocation fails
- Location: `src/lib/imageProcessing/transforms.ts:44-55`
- If `getContext('2d')` returns null, `resizeImageDataUrl` returns the original `src` with the new requested `width`/`height`. Downstream code treats the unchanged image as resized, causing dimension metadata to disagree with actual pixels.
- Suggested fix: reject with an error or return original dimensions with the original source.

### 5. Sample-image action can remain stuck in busy state after navigation/unmount
- Location: `src/components/landing/ToolActionModal.tsx:32-43`
- The sample loader has no cancellation or mounted guard. If its image load errors, busy remains true (the modal button will remain disabled); if the component unmounts before load, the callback still sets React state and navigates.
- Impact: stale callbacks/navigation and a modal that cannot retry after a failed load.
- Suggested fix: handle load errors visibly, cancel or ignore stale loads, and reset busy on every exit path.

## Risks and product limitations worth deciding

### 6. AI tools are placeholders
- Location: `src/components/landing/ToolActionModal.tsx:155-179`
- AI tool cards open a “Coming Soon” dialog. Background removal, face swap, blur, and similar catalog tools do not perform AI operations.
- This is clearly presented in the UI, so it is a product limitation rather than a hidden implementation failure.

### 7. Dashboard navigation has inert items
- Location: `src/components/dashboard/DashboardPage.tsx:65-74`
- “My Projects”, “Settings”, and “Help” entries have no `href` or click handler. They look like navigation options but do nothing.

## Verification

- `npm run lint`: passed.
- `npx tsc --noEmit`: passed.
- `npm run build`: Next.js 16.4.6 started production compilation but produced no completion/error output after an extended wait. It was interrupted so the review could finish. Build result is therefore unverified; the Windows-specific shell commands above remain a separate confirmed portability issue.
- No automated test suite or browser E2E suite was present in the project scripts/files.

## Review limits

The project is a substantial canvas editor with many feature paths. This report records issues supported by direct code inspection and static checks; it does not claim every possible browser, image-format, or interaction bug has been exhaustively exercised.
