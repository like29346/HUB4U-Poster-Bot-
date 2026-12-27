HUB4U POSTER BOT - CLOUDFLARE WORKER

Yeh project har naye Telegram photo post ke neeche center me transparent JOIN HUB4U banner lagane ke liye hai. Text-only post par filename link aur Powered By footer bhi lagta hai.

GITHUB UPLOAD:
1. ZIP extract karein.
2. GitHub par naya repository banayein.
3. Folder ke andar ki saari files upload karein: src.js, package.json, wrangler.toml aur assets/join-hub4u.png.

DEPLOY:
1. Cloudflare Workers & Pages me naya Worker banayein aur GitHub repository connect karein, ya Wrangler se deploy karein.
2. Project dependencies install karein: npm install
3. Deploy karein: npx wrangler deploy
4. Worker Settings > Variables and Secrets me do secrets add karein:
   BOT_TOKEN = Telegram bot token
   WEBHOOK_SECRET = apna random secret

PNG banner project ke assets folder me hai aur Wrangler Data module ke roop me bundle hota hai; alag public image URL ki zaroorat nahi.

WEBHOOK SETUP:
https://YOUR-WORKER.workers.dev/?setup=YOUR_WEBHOOK_SECRET

Bot ko Telegram channel ka admin banayein aur post edit karne ki permission dein.
Sirf webhook lagne ke baad aane wali nayi photo posts process hongi; purani posts automatically update nahi hongi.
Pehle test channel me ek photo post se test karein.
