-- Desconto já na montagem do orçamento (Novo orçamento, dez/2026).
-- Antes o desconto só entrava pela aprovação (approve_treatment_plan). Agora o
-- membro pode gravá-lo enquanto o orçamento está aberto; a política
-- "orçamentos: membro edita aberto" continua limitando a draft/presented, e a
-- aprovação segue conferindo que o desconto não passa do valor aprovado.
-- Sem check contra total_cents: ao salvar, os itens são apagados e incluídos de
-- novo, e o total passa por zero no meio da operação.
grant insert (discount_cents) on public.treatment_plans to authenticated;
grant update (discount_cents) on public.treatment_plans to authenticated;
