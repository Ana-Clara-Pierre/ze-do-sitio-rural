-- Papéis (separados do perfil)
CREATE TYPE public.app_role AS ENUM ('tecnico');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "ver os proprios papeis" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "ativar perfil de tecnico" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND role = 'tecnico');
CREATE POLICY "desativar perfil de tecnico" ON public.user_roles FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Perfis
CREATE TABLE public.perfis (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text,
  propriedade jsonb NOT NULL DEFAULT '{}'::jsonb,
  modulos text[] NOT NULL DEFAULT '{}',
  parametros jsonb NOT NULL DEFAULT '{}'::jsonb,
  modo_facil boolean NOT NULL DEFAULT true,
  som_desligado boolean NOT NULL DEFAULT false,
  compartilhar boolean NOT NULL DEFAULT false,
  cadastro_etapa integer NOT NULL DEFAULT 0,
  avisos_resolvidos jsonb NOT NULL DEFAULT '{}'::jsonb,
  pilha jsonb,
  inicio timestamptz NOT NULL DEFAULT now(),
  atualizado_em bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.perfis TO authenticated;
GRANT ALL ON public.perfis TO service_role;
ALTER TABLE public.perfis ENABLE ROW LEVEL SECURITY;

-- Autorizações agricultor -> técnico
CREATE TABLE public.autorizacoes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agricultor_id uuid NOT NULL,
  tecnico_id uuid NOT NULL,
  tecnico_nome text,
  agricultor_email text,
  status text NOT NULL DEFAULT 'pendente',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agricultor_id, tecnico_id),
  CONSTRAINT autorizacoes_status_check CHECK (status IN ('pendente','autorizado','recusado'))
);
GRANT SELECT, DELETE ON public.autorizacoes TO authenticated;
GRANT UPDATE (status, updated_at) ON public.autorizacoes TO authenticated;
GRANT ALL ON public.autorizacoes TO service_role;
ALTER TABLE public.autorizacoes ENABLE ROW LEVEL SECURITY;

-- O técnico só vê quando o agricultor autorizou e a opção "Técnico pode ver" está ligada
CREATE OR REPLACE FUNCTION public.pode_ver(_agricultor uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.autorizacoes a
    JOIN public.perfis p ON p.user_id = a.agricultor_id
    WHERE a.agricultor_id = _agricultor
      AND a.tecnico_id = auth.uid()
      AND a.status = 'autorizado'
      AND p.compartilhar = true
  )
$$;

CREATE POLICY "agricultor e tecnico veem a autorizacao" ON public.autorizacoes FOR SELECT TO authenticated
  USING (agricultor_id = auth.uid() OR tecnico_id = auth.uid());
CREATE POLICY "agricultor decide a autorizacao" ON public.autorizacoes FOR UPDATE TO authenticated
  USING (agricultor_id = auth.uid()) WITH CHECK (agricultor_id = auth.uid());
CREATE POLICY "agricultor ou tecnico apagam a autorizacao" ON public.autorizacoes FOR DELETE TO authenticated
  USING (agricultor_id = auth.uid() OR tecnico_id = auth.uid());

CREATE POLICY "ver o proprio perfil ou autorizado" ON public.perfis FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.pode_ver(user_id));
CREATE POLICY "criar o proprio perfil" ON public.perfis FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "mudar o proprio perfil" ON public.perfis FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "apagar o proprio perfil" ON public.perfis FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Registros do dia a dia
CREATE TABLE public.registros (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  data timestamptz NOT NULL,
  modulo text NOT NULL,
  acao text NOT NULL,
  quantidade numeric,
  opcao text,
  cultura text,
  nota text,
  origem text NOT NULL DEFAULT 'toque',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX registros_user_data_idx ON public.registros (user_id, data);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.registros TO authenticated;
GRANT ALL ON public.registros TO service_role;
ALTER TABLE public.registros ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ver registros proprios ou autorizados" ON public.registros FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.pode_ver(user_id));
CREATE POLICY "criar registros proprios" ON public.registros FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "mudar registros proprios" ON public.registros FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "apagar registros proprios" ON public.registros FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Dinheiro
CREATE TABLE public.financeiro (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  data timestamptz NOT NULL,
  tipo text NOT NULL,
  categoria text NOT NULL,
  valor numeric NOT NULL,
  origem text NOT NULL DEFAULT 'toque',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT financeiro_tipo_check CHECK (tipo IN ('in','out'))
);
CREATE INDEX financeiro_user_data_idx ON public.financeiro (user_id, data);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financeiro TO authenticated;
GRANT ALL ON public.financeiro TO service_role;
ALTER TABLE public.financeiro ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ver financeiro proprio ou autorizado" ON public.financeiro FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.pode_ver(user_id));
CREATE POLICY "criar financeiro proprio" ON public.financeiro FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "mudar financeiro proprio" ON public.financeiro FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "apagar financeiro proprio" ON public.financeiro FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Plantios
CREATE TABLE public.plantios (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  modulo text NOT NULL,
  cultura text NOT NULL,
  data timestamptz NOT NULL,
  fase integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX plantios_user_idx ON public.plantios (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plantios TO authenticated;
GRANT ALL ON public.plantios TO service_role;
ALTER TABLE public.plantios ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ver plantios proprios ou autorizados" ON public.plantios FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.pode_ver(user_id));
CREATE POLICY "criar plantios proprios" ON public.plantios FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY "mudar plantios proprios" ON public.plantios FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "apagar plantios proprios" ON public.plantios FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Visitas do técnico
CREATE TABLE public.visitas (
  id uuid PRIMARY KEY,
  agricultor_id uuid NOT NULL,
  autor_id uuid NOT NULL,
  data timestamptz NOT NULL,
  texto text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX visitas_agricultor_idx ON public.visitas (agricultor_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.visitas TO authenticated;
GRANT ALL ON public.visitas TO service_role;
ALTER TABLE public.visitas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ver visitas" ON public.visitas FOR SELECT TO authenticated USING (agricultor_id = auth.uid() OR public.pode_ver(agricultor_id));
CREATE POLICY "registrar visita" ON public.visitas FOR INSERT TO authenticated
  WITH CHECK (autor_id = auth.uid() AND (agricultor_id = auth.uid() OR public.pode_ver(agricultor_id)));
CREATE POLICY "mudar visita" ON public.visitas FOR UPDATE TO authenticated
  USING (agricultor_id = auth.uid() OR (autor_id = auth.uid() AND public.pode_ver(agricultor_id)))
  WITH CHECK (agricultor_id = auth.uid() OR (autor_id = auth.uid() AND public.pode_ver(agricultor_id)));
CREATE POLICY "apagar visita" ON public.visitas FOR DELETE TO authenticated
  USING (agricultor_id = auth.uid() OR (autor_id = auth.uid() AND public.pode_ver(agricultor_id)));

-- Recomendações do técnico
CREATE TABLE public.recomendacoes (
  id uuid PRIMARY KEY,
  agricultor_id uuid NOT NULL,
  autor_id uuid NOT NULL,
  data timestamptz NOT NULL,
  modulo text NOT NULL,
  texto text NOT NULL,
  entendido boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX recomendacoes_agricultor_idx ON public.recomendacoes (agricultor_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recomendacoes TO authenticated;
GRANT ALL ON public.recomendacoes TO service_role;
ALTER TABLE public.recomendacoes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ver recomendacoes" ON public.recomendacoes FOR SELECT TO authenticated USING (agricultor_id = auth.uid() OR public.pode_ver(agricultor_id));
CREATE POLICY "enviar recomendacao" ON public.recomendacoes FOR INSERT TO authenticated
  WITH CHECK (autor_id = auth.uid() AND (agricultor_id = auth.uid() OR public.pode_ver(agricultor_id)));
CREATE POLICY "mudar recomendacao" ON public.recomendacoes FOR UPDATE TO authenticated
  USING (agricultor_id = auth.uid() OR (autor_id = auth.uid() AND public.pode_ver(agricultor_id)))
  WITH CHECK (agricultor_id = auth.uid() OR (autor_id = auth.uid() AND public.pode_ver(agricultor_id)));
CREATE POLICY "apagar recomendacao" ON public.recomendacoes FOR DELETE TO authenticated
  USING (agricultor_id = auth.uid() OR (autor_id = auth.uid() AND public.pode_ver(agricultor_id)));

-- Técnico pede acesso pelo e-mail do agricultor (não revela se o e-mail existe)
CREATE OR REPLACE FUNCTION public.solicitar_acesso(_email text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _agr uuid;
  _nome text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'tecnico') THEN
    RAISE EXCEPTION 'apenas tecnicos podem pedir acesso';
  END IF;
  SELECT id INTO _agr FROM auth.users WHERE lower(email) = lower(trim(_email)) LIMIT 1;
  IF _agr IS NULL OR _agr = auth.uid() THEN
    RETURN;
  END IF;
  SELECT coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', email) INTO _nome FROM auth.users WHERE id = auth.uid();
  INSERT INTO public.autorizacoes (agricultor_id, tecnico_id, tecnico_nome, agricultor_email, status)
  VALUES (_agr, auth.uid(), _nome, lower(trim(_email)), 'pendente')
  ON CONFLICT (agricultor_id, tecnico_id) DO UPDATE
    SET status = CASE WHEN public.autorizacoes.status = 'autorizado' THEN 'autorizado' ELSE 'pendente' END,
        tecnico_nome = EXCLUDED.tecnico_nome,
        updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.solicitar_acesso(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.solicitar_acesso(text) TO authenticated;

-- Técnico autorizado ajusta os parâmetros dos avisos
CREATE OR REPLACE FUNCTION public.definir_parametros(_agricultor uuid, _parametros jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (auth.uid() = _agricultor OR public.pode_ver(_agricultor)) THEN
    RAISE EXCEPTION 'sem autorizacao';
  END IF;
  UPDATE public.perfis
     SET parametros = _parametros,
         atualizado_em = (extract(epoch from clock_timestamp()) * 1000)::bigint,
         updated_at = now()
   WHERE user_id = _agricultor;
END;
$$;
REVOKE ALL ON FUNCTION public.definir_parametros(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.definir_parametros(uuid, jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.pode_ver(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pode_ver(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

-- updated_at
CREATE OR REPLACE FUNCTION public.tocar_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;
CREATE TRIGGER perfis_updated_at BEFORE UPDATE ON public.perfis FOR EACH ROW EXECUTE FUNCTION public.tocar_updated_at();
CREATE TRIGGER autorizacoes_updated_at BEFORE UPDATE ON public.autorizacoes FOR EACH ROW EXECUTE FUNCTION public.tocar_updated_at();

-- Perfil criado ao entrar pela primeira vez
CREATE OR REPLACE FUNCTION public.criar_perfil()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.perfis (user_id, nome)
  VALUES (NEW.id, coalesce(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name'))
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER ao_criar_usuario AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.criar_perfil();