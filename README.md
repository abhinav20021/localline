# LocalLine
A voice-first local commerce agent for the Livelihoods and Small Business theme. Ask for a product or service, review the transcript and extracted terms, see nearby shops and home businesses, and compare their simulated replies one call at a time.

## Start with Docker Compose

Run this command from the repository root.

```sh
docker compose up --build
```

Open [LocalLine on localhost:3000](http://localhost:3000). The main screen loads without a `.env` file or API keys. Try the walkthrough below with a typed request. Compose stores demo bookings in the `localline-data` volume. Run `docker compose down` to stop the app.

## Run directly with Node.js

With Node.js 24 or later installed, run `npm start` from the repository root and open [localhost:8000](http://localhost:8000). The app uses Node’s built-in HTTP server and SQLite support. It builds its assets on startup and requires no npm package installation.

## Judge walkthrough
Enter “I need one kg of eggless chocolate cake in Miyapur by tomorrow 6 pm under ₹900.” Search, start simulated calls, and compare Oven Lane at ₹750 (too late) with Amma’s Home Bakes at ₹850. Book the matching offer. Also try “I need 50 notebooks in Kukatpally tomorrow by 2 pm under ₹2800.”

## Data and boundaries
The original synthetic directory in backend/data/merchants.json has 75 entries spanning 12 trades and three Hyderabad neighbourhoods. Source tags distinguish a mock Places search from an opt-in home-business directory. The backend filters service capability and requested delivery, computes straight-line distance from the named neighbourhood centre, shortlists up to three businesses within 2.5 km and requests quotes sequentially. Stock, price, deadlines, calls and bookings are simulated.

## Speech
Use a microphone-enabled browser on localhost or HTTPS. Browser captions and the optional on-device Whisper model can work without a provider key. Initial model download requires internet. For Sarvam, use Voice settings for a temporary tab-only key, or copy .env.example to .env and run `node --env-file=.env local.mjs`. API integration is optional and sends completed audio to Sarvam. Keep credentials and local SQLite files out of Git.

Inspired by the intent → merchant → offer workflow and directory structure of [Paytm Intent Mesh](https://github.com/shoaib2000857/Paytm-AI-Hackathon-Hyderabad-Team-Starfire). LocalLine uses its own implementation and fictional merchants.
