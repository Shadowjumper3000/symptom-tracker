import { AuthForm } from "../AuthForm";
import { login } from "../actions";

export default function Login() {
  return (<><h1>Log in</h1><AuthForm action={login} submit="Log in" /><p className="hint"><a href="/register">Create account</a></p></>);
}
