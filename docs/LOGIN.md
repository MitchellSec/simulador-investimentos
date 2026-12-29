# Login com e-mail e senha

O Google já funciona sozinho. Para o cadastro por e-mail, o Supabase precisa de um endereço que envie os códigos. Sem isso, ele só envia para quem é da equipe do projeto, e 2 e-mails por hora.

## 1. Senha de app do Gmail

1. Na conta do Google que vai enviar os e-mails, ligue a verificação em duas etapas.
2. Abra https://myaccount.google.com/apppasswords, crie uma senha com o nome "Rendário" e copie as 16 letras. Ela não é a senha do Gmail e pode ser apagada quando quiser.

## 2. Envio no Supabase

No painel, em Authentication > Emails > SMTP Settings, ligue o SMTP próprio:

| Campo | Valor |
|---|---|
| Sender email | o Gmail que envia |
| Sender name | Rendário |
| Host | smtp.gmail.com |
| Port | 465 |
| Username | o mesmo Gmail |
| Password | as 16 letras, sem espaços |

## 3. Modelos dos e-mails

Em Authentication > Emails > Templates, troque o conteúdo todo:

- **Confirm sign up**: assunto "Seu código do Rendário", conteúdo de `supabase/emails/confirmar.html`
- **Reset password**: assunto "Código para criar senha nova", conteúdo de `supabase/emails/senha.html`

Os modelos mandam um código, sem link. O app pede esse código na própria tela.

## 4. Regras

- Authentication > URL Configuration: Site URL `https://rendario.vercel.app`
- Authentication > Sign In / Providers > Email: "Confirm email" ligado e senha com no mínimo 8 caracteres

## 5. Ligar

Em `public/config.js`, troque `window.EMAIL_LOGIN = false` por `true`. Teste com um e-mail que não seja da equipe: criar conta, sair, entrar e "Esqueci a senha".

Uma conta comum do Gmail envia até 500 e-mails por dia. Se o app crescer, troque por um serviço de envio.
