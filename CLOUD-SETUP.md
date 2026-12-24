# Turn on cloud save (Google sign-in)

The site already has the sign-in code. It stays hidden until it is connected to a free Firebase project that you own.
This takes about 10 minutes and needs only your Google account. The free "Spark" plan has no credit card, so it can't bill you.

## 1. Create the Firebase project
1. Go to https://console.firebase.google.com and sign in with your Google account.
2. Click **Create a project** (or **Add project**). Name it something like `scripture-mastery-week`.
3. Turn **Google Analytics** off (not needed), then click **Create project**.

## 2. Turn on Google sign-in
1. In the left menu open **Build > Authentication**, then click **Get started**.
2. On the **Sign-in method** tab choose **Google**, flip **Enable** on, pick your email as the support email, and click **Save**.
3. Open the **Settings** tab of Authentication, then **Authorized domains**. Click **Add domain** and enter `germaldish.github.io`.

## 3. Create the database
1. In the left menu open **Build > Firestore Database** and click **Create database**.
2. Keep the default edition, pick a location near you (for example `nam5 (United States)`), and choose **Start in production mode**.
3. When it opens, go to the **Rules** tab, replace everything there with the contents of `firestore.rules`, and click **Publish**.

## 4. Register the website and copy its settings
1. Click the gear next to **Project Overview**, then **Project settings**.
2. Under **Your apps**, click the web icon `</>`. Give it a nickname such as `website`. Leave Firebase Hosting unchecked and click **Register app**.
3. Firebase shows a block of code with `const firebaseConfig = { apiKey: ..., authDomain: ..., projectId: ..., ... }`.
   Copy just that `{ ... }` object and paste it into the project chat. These values are meant to be public (every Firebase website shows them), so it's safe to share. They are not a password.
4. Optional but nice: on the same **General** tab, set **Public-facing name** to `Scripture Mastery Week`. That's the name people see on the Google sign-in screen.

Claude then puts the settings in `cloud-config.js` and publishes once you approve.

## 5. Turn on Jeopardy phones (host view and buzzers)
1. Open **Build > Authentication > Sign-in method**, click **Add new provider**, choose **Anonymous**, flip **Enable** on, and click **Save**. Phones use this to join a game without an account.
2. Open **Build > Firestore Database > Rules**, replace everything there with the contents of `firestore.rules`, and click **Publish**.

## Optional: lock the key to your site
In https://console.cloud.google.com pick the same project, open **APIs & Services > Credentials**, click the **Browser key**,
choose **Websites** under application restrictions, add `https://germaldish.github.io/*`, and save.

## What it stores
- `users/{id}`: the person's display name and when they last visited.
- `users/{id}/data/progress`: "I know it" marks (verse id and the time it was marked) and verses they added.
- Later features (notes and more) get their own collections under `users/{id}`.
- `rooms/{code}`: a Jeopardy game being played with phones: team names, scores, player names and the open clue. It is removed when the host turns phones off.
The rules let each person read and write only their own data. Anyone can delete their cloud data with the **Delete cloud data** link on the site.

## Free limits (Spark plan)
Firestore's free tier allows tens of thousands of reads and writes a day, and each visit uses only a couple of reads,
so it covers many families. If the limit were ever hit, saving would pause until the next day; it never charges.
