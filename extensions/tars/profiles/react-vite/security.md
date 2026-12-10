# Security

What the browser app exposes or runs, for React and Vite. Rules that refine a baseline rule name it.

## raw-html: Only sanitized or trusted HTML reaches the page

- **Severity:** blocker
- **Look for:** `dangerouslySetInnerHTML` or `innerHTML` that receives text from users, a server
  response or a URL, with no sanitizer in between. Refines
  `baseline/security#injection`.
- **Not a finding:** HTML that is a constant in the code, or that a sanitizer such as DOMPurify
  has cleaned in the same function.

## client-env-secret: Nothing in the client bundle is secret

- **Severity:** blocker
- **Look for:** keys, tokens or passwords in `VITE_` variables, in `.env` files that Vite exposes,
  in `import.meta.env`, or in any constant that ships to the browser. Refines
  `baseline/security#secret-in-code`.
- **Not a finding:** public identifiers, such as a publishable key or a public API address.

## unsafe-url: Links, sources and redirects built from input allow only safe schemes

- **Severity:** major
- **Look for:** `href`, `src`, `window.location` or a router redirect that takes a value from the
  URL, a response or the user without checking that it is `http`, `https` or a relative path, so
  `javascript:` and `data:` values pass.
