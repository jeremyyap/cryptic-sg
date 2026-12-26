// The four Lambda entry points, wired to S3, DynamoDB, Auth0 and Telegram:
//   index.handler  the editor API (app.mjs)
//   index.publish  the daily publisher (publish.mjs)
//   index.page     each clue's page and picture, for shared links (page.mjs)
//   index.feedback  saves players' feedback, for anyone

import { createVerifier, list } from "@jeremyyap/shared/lambda/auth";
import { createFeedbackHandler } from "@jeremyyap/shared/lambda/feedback";
import { createFeedbackStore } from "@jeremyyap/shared/lambda/feedbackStore";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { S3Client } from "@aws-sdk/client-s3";
import { createHandler } from "./app.mjs";
import { createPageHandler } from "./page.mjs";
import { createPublisher } from "./publish.mjs";
import { createS3Store } from "./store.mjs";

const {
  QUEUE_BUCKET,
  SITE_BUCKET,
  SITE_URL,
  FEEDBACK_TABLE,
  FEEDBACK_LIMIT_KEY,
  AUDIENCE,
  TOKEN_ISSUER,
  JWKS_URI,
  ADMINS,
  TELEGRAM_BOT_TOKEN,
  TELEGRAM_CHAT_ID,
} = process.env;

const store = createS3Store(new S3Client({}), {
  queue: QUEUE_BUCKET,
  site: SITE_BUCKET,
});

const feedbackStore = createFeedbackStore(
  new DynamoDBClient({}),
  FEEDBACK_TABLE,
);

// Only the API has these settings; the other functions run without them.
const verify =
  JWKS_URI &&
  createVerifier({
    issuer: TOKEN_ISSUER,
    audience: AUDIENCE,
    jwksUri: JWKS_URI,
  });

// Posts to Telegram, if a chat is set. The clue is already live by now, so a
// failure is only logged.
async function announce(date) {
  if (!TELEGRAM_CHAT_ID) return;
  try {
    const response = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHAT_ID,
          text: `New Cryptic SG clue: ${SITE_URL}/${date}`,
        }),
      },
    );
    if (!response.ok) console.error("telegram refused:", response.status);
  } catch (err) {
    // Not err.message, which could hold the URL and so the token.
    console.error("telegram failed:", err.name);
  }
}

export const handler = createHandler({
  store,
  feedbackStore,
  verify,
  admins: list(ADMINS),
});
export const publish = createPublisher({ store, announce });
export const page = createPageHandler({ store, siteUrl: SITE_URL });

// Only the feedback function has the key.
export const feedback =
  FEEDBACK_LIMIT_KEY &&
  createFeedbackHandler({ store: feedbackStore, limitKey: FEEDBACK_LIMIT_KEY });
