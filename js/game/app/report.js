import { completedPercent } from '../sim/progress.js';

/**
 * What the platform hears of the player's progress, read from the app after
 * every tick: how much of the game is done (at the start, and whenever it
 * changes) and a celebration when a world is won for the first time (won
 * again, it is no rare moment).
 *
 * @param {{happytime: () => void, reportCompletion: (percent: number) => void}} platform
 * @returns {(app: {progress: import('../sim/progress.js').Progress}) => void}
 */
export function createProgressReport(platform) {
    let sent = null;
    let wonBefore = null;
    return (app) => {
        const won = app.progress.won.length;
        if (wonBefore !== null && won > wonBefore) platform.happytime();
        wonBefore = won;
        const percent = completedPercent(app.progress);
        if (percent === sent) return;
        sent = percent;
        platform.reportCompletion(percent);
    };
}
