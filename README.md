# StudySpark – AI Study Companion

A real website: AI tutor, quiz generator and notes summarizer. The browser never sees your API key;
it talks to `/api/ai` on your server, and the server calls the Anthropic API.

```
public/index.html   the website (dashboard + 3 tools)
server.js           Express server: serves the site, proxies AI requests, rate-limits, security headers
.env                YOUR secret key (you create this; never share or commit it)
```

## 1. Get an API key
1. Create an account at https://console.anthropic.com and add a small amount of credit.
2. In Settings → Limits, set a **monthly spend limit** (protects you from surprise bills).
3. Create an API key under API Keys and copy it. (A Claude Pro/Max subscription is separate and cannot be used as this key.)

## 2. Run it on your computer
Install Node.js 18+ from https://nodejs.org, then in this folder:
```
npm install
cp .env.example .env      (Windows: copy .env.example .env)
```
Open `.env`, paste your key after `ANTHROPIC_API_KEY=`, then:
```
npm start
```
Visit http://localhost:3000. If the red "awaiting setup" banner shows, the key is missing.

## 3. Put it online (example: Render.com)
1. Put this folder in a GitHub repository (`.gitignore` already excludes `.env` and `node_modules`).
2. On Render: New → Web Service → connect the repo.
   Build command: `npm install`   Start command: `npm start`
3. Under Environment, add `ANTHROPIC_API_KEY` = your key (paste it there, not in the code).
4. Deploy. You get a free `https://yourapp.onrender.com` address with SSL already enabled.
   (Railway, Fly.io, or any Node host work the same way: set the env var, run `npm start`.)

## 4. Custom domain + SSL
1. Buy a domain (Namecheap, Cloudflare, etc.).
2. In your host's dashboard (Render: Settings → Custom Domains) add `yourdomain.com` and `www.yourdomain.com`.
   The host shows the exact DNS records to create – use those values.
3. At your registrar's DNS page create them. Typically:
   | Name | Type | Value |
   |------|------|-------|
   | www  | CNAME | `yourapp.onrender.com` (what the host shows) |
   | @    | A (or ALIAS/ANAME) | the address the host shows |
   Remove any old parking records on the same names first.
4. Wait for DNS (usually minutes, up to 48 h; check at dnschecker.org), then click Verify in the host.
5. SSL: the host issues a free HTTPS certificate automatically after DNS is correct. `server.js` already sends an HSTS header.
6. Visit `https://yourdomain.com` and check the padlock.

## Security notes
- The key lives only in the server's environment variable. If it ever leaks, delete it in the Console and create a new one.
- Built in: input validation, 20 requests/minute per IP (change with `RATE_LIMIT_PER_MIN`), 200 KB body limit, strict security headers.
- Free hosting tiers may "sleep"; the first request after a pause can be slow.
- Choose the model with `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`). Cheaper models cost less per student.
