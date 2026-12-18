import { getDb } from "./db";
import { startScheduler } from "./lib/reminders";

startScheduler(getDb);
