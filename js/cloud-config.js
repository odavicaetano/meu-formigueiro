// Configuração do save na nuvem (Supabase).
// A chave "anon" é pública por natureza: a segurança vem das regras (RLS) do banco.
// Enquanto os dois campos estiverem vazios, o jogo funciona só com o save do navegador.
window.CLOUD_CONFIG = {
  url: 'https://bxhdccvwfniurivogrre.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ4aGRjY3Z3Zm5pdXJpdm9ncnJlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5ODU2NjcsImV4cCI6MjExMTU2MTY2N30.Kpeu6La9M0f0x4rhgOUhXLx7PgJ-ox3HQ3IOqLYUfjY',
};
