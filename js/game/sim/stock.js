import { STOCK_CAP } from '../config/tuning.js';

/**
 * The stores: how many of each material the player has. Pure helpers on
 * `state.stock`.
 */

/** @param {Record<string, number>} stock @param {Record<string, number>} cost */
export function canAfford(stock, cost) {
    return Object.entries(cost).every(([id, n]) => (stock[id] ?? 0) >= n);
}

/** What is still short of a cost: {} when it can be paid. @param {Record<string, number>} stock @param {Record<string, number>} cost */
export function missing(stock, cost) {
    /** @type {Record<string, number>} */
    const short = {};
    for (const [id, n] of Object.entries(cost)) if ((stock[id] ?? 0) < n) short[id] = n - (stock[id] ?? 0);
    return short;
}

/** Takes a cost out (the caller checked it is there). */
export function pay(stock, cost) {
    for (const [id, n] of Object.entries(cost)) {
        stock[id] = (stock[id] ?? 0) - n;
        if (stock[id] <= 0) delete stock[id];
    }
}

/** Adds to the stores, up to the cap. @returns {number} how many went in */
export function give(stock, id, n = 1) {
    const before = stock[id] ?? 0;
    stock[id] = Math.min(STOCK_CAP, before + n);
    return stock[id] - before;
}

/** A list of ids as a cost: ['iron', 'iron', 'fire'] is {iron: 2, fire: 1}. @param {string[]} ids */
export function costOf(ids) {
    /** @type {Record<string, number>} */
    const cost = {};
    for (const id of ids) cost[id] = (cost[id] ?? 0) + 1;
    return cost;
}
