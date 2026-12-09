export function calculateSettlements(members, expenses) {
  const balances = {}
  members.forEach((m) => (balances[m] = 0))

  expenses.forEach(({ amount, paid_by, split_between }) => {
    const numAmount = parseFloat(amount)
    if (!split_between || split_between.length === 0 || isNaN(numAmount)) return
    const share = numAmount / split_between.length
    if (balances[paid_by] !== undefined) balances[paid_by] += numAmount
    split_between.forEach((person) => {
      if (balances[person] !== undefined) balances[person] -= share
    })
  })

  const debtors = []
  const creditors = []

  Object.entries(balances).forEach(([person, bal]) => {
    if (bal < -0.01) debtors.push({ person, amount: -bal })
    else if (bal > 0.01) creditors.push({ person, amount: bal })
  })

  const settlements = []
  let i = 0
  let j = 0

  while (i < debtors.length && j < creditors.length) {
    const payAmount = Math.min(debtors[i].amount, creditors[j].amount)
    settlements.push({
      from: debtors[i].person,
      to: creditors[j].person,
      amount: payAmount.toFixed(2),
    })
    debtors[i].amount -= payAmount
    creditors[j].amount -= payAmount
    if (debtors[i].amount < 0.01) i++
    if (creditors[j].amount < 0.01) j++
  }

  return { balances, settlements }
}