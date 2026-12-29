import { initializeApp, deleteApp, getApps } from 'firebase/app';
import { createUserWithEmailAndPassword, getAuth } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { Role } from '@/types/obra';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY!,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN!,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID!,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET!,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID!,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID!,
};

export async function criarUsuario(params: {
  nome: string;
  email: string;
  senha: string;
  role: Role;
}) {
  const nome = params.nome.trim();
  const email = params.email.trim().toLowerCase();
  const senha = params.senha;

  if (!nome) throw new Error('Informe o nome.');
  if (!email.includes('@')) throw new Error('E-mail inválido.');
  if (senha.length < 6) throw new Error('A senha precisa ter no mínimo 6 caracteres.');

  // App secundário: cria o Auth user sem deslogar o admin
  const secondaryName = `secondary-${Date.now()}`;
  const secondaryApp = initializeApp(firebaseConfig, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, senha);
    const uid = cred.user.uid;

    await setDoc(doc(db, 'profiles', uid), {
      nome,
      email,
      role: params.role,
      created_at: serverTimestamp(),
    });

    return { uid, email, nome, role: params.role };
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: string }).code)
        : '';

    if (code === 'auth/email-already-in-use') {
      throw new Error('Este e-mail já está cadastrado.');
    }
    if (code === 'auth/invalid-email') {
      throw new Error('E-mail inválido.');
    }
    if (code === 'auth/weak-password') {
      throw new Error('Senha muito fraca (mínimo 6 caracteres).');
    }
    if (err instanceof Error) throw err;
    throw new Error('Não foi possível criar o usuário.');
  } finally {
    try {
      await deleteApp(secondaryApp);
    } catch {
      // ignora
    }
    // limpa referência se ficou na lista
    void getApps();
  }
}