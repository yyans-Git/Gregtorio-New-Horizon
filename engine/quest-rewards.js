(function(root) {
  'use strict';

  function status(state, quest) {
    const items = Array.isArray(quest?.rewards) ? quest.rewards : [];
    const coins = GD.questCurrencyRewards?.[quest?.id] || [];
    const groups = [
      {id:String(quest?.id),items,coins},
      ...Object.entries(quest?.additionalRewards||{}).map(([id,items])=>({id:quest.id+':'+id,items,coins:[]}))
    ].filter(group=>group.items.length||group.coins.length);
    const pending = groups.filter(group=>state.questRewardClaims?.[group.id]!==true);
    const hasRewards = groups.length>0;
    return {items:groups.flatMap(group=>group.items),coins,hasRewards,pending,
      claimed:hasRewards&&!pending.length,canClaim:pending.length>0&&!!state.quests?.[quest?.id]};
  }

  function claim(state, quest, deliver) {
    const reward = status(state, quest);
    if (!reward.hasRewards) return {ok: false, code: 'NO_REWARD'};
    if (reward.claimed) return {ok: false, code: 'ALREADY_CLAIMED'};
    if (!reward.canClaim) return {ok: false, code: 'QUEST_INCOMPLETE'};

    const coins = reward.pending.flatMap(group=>group.coins);
    const balances = coins.length ? TASK_CURRENCIES.creditPlan(state, coins) : null;
    if (coins.length && !balances) return {ok: false, code: 'INVALID_REWARD'};
    const items = [];
    for (const entry of reward.pending.flatMap(group=>group.items)) {
      if (typeof entry?.k !== 'string' || !Number.isSafeInteger(entry.n) || entry.n < 1) {
        return {ok: false, code: 'INVALID_REWARD'};
      }
      const k = CONTENT.canonicalKey(entry.k);
      const item = CONTENT.item(k);
      if (!item || item.meta === 32767 || !CONTENT_SCOPE.allowed(k)) {
        return {ok: false, code: 'INVALID_REWARD'};
      }
      items.push({k, n: entry.n});
    }

    const result = !items.length ? {ok: true} : deliver ? deliver(state, items)
      : COMMANDS.exchange(state, [], items, {requireOutputSpace: true});
    if (!result.ok) return result;
    if (balances) state.taskCurrencyBalances = balances;
    const claims=state.questRewardClaims??={};
    for(const group of reward.pending) claims[group.id]=true;
    return {...result, coins};
  }

  function restore(state) {
    const claims = state.questRewardClaims;
    state.questRewardClaims = claims && typeof claims === 'object' && !Array.isArray(claims)
      ? Object.fromEntries(Object.entries(claims).filter(([id, claimed]) => /^\d+(?::[a-z][a-z0-9-]*)?$/.test(id) && claimed === true))
      : {};
  }

  root.QUEST_REWARDS = {status, claim, restore};
})(typeof window !== 'undefined' ? window : globalThis);

STATE_SCHEMA.register('quest-rewards', ['questRewardClaims']);
