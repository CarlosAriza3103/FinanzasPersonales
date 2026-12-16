import { supabase } from './config.js';

export async function getTransactions() {
  const { data, error } = await supabase
    .from('transacciones')
    .select('*')
    .order('fecha', { ascending: false })
    .order('id', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function createTransaction(payload) {
  const { error } = await supabase.from('transacciones').insert([payload]);
  if (error) throw error;
}

export async function deleteTransaction(id) {
  const { error } = await supabase.from('transacciones').delete().eq('id', id);
  if (error) throw error;
}

export async function getGoals() {
  const { data, error } = await supabase
    .from('metas')
    .select('*')
    .order('id', { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function createGoal(payload) {
  const { error } = await supabase.from('metas').insert([payload]);
  if (error) throw error;
}

export async function updateGoalAmount(id, newAmount) {
  const { error } = await supabase
    .from('metas')
    .update({ monto_actual: newAmount })
    .eq('id', id);

  if (error) throw error;
}