import { GoogleLogin } from "@react-oauth/google";
import { Card, CardBody, CardHeader } from "@nextui-org/react";
import { toast } from "react-toastify";

type SignInProps = {
  handleSuccess: (response: any) => void;
};

const SignInButton = ({ handleSuccess }: SignInProps) => {
  return (
    <div>
      <Card className="w-[300px] sm:w-[400px] border-solid border-2 border-gray-600">
        <CardHeader>
          <p className="text-lg ">Welcome to Team Sync 🔥!</p>
        </CardHeader>
        <CardBody>
          <GoogleLogin
            onSuccess={handleSuccess}
            onError={() => {
              toast.error("Google login failed. Please try again.");
            }}
          />
        </CardBody>
      </Card>
    </div>
  );
};

export default SignInButton;
