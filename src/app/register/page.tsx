import { AuthForm } from "../AuthForm";
import { register } from "../actions";

export default function Register() {
  return (<><h1>Create account</h1><AuthForm action={register} submit="Create account" newPassword /><p className="hint"><a href="/login">Log in</a></p></>);
}
