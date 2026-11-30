from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import ChangePasswordSerializer, UserSerializer


class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)


class ChangePasswordView(APIView):
    def post(self, request):
        s = ChangePasswordSerializer(data=request.data, context={"request": request})
        s.is_valid(raise_exception=True)
        request.user.set_password(s.validated_data["new_password"])
        request.user.must_change_password = False
        request.user.save(
            update_fields=["password", "must_change_password", "updated_at"]
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class LoginView(APIView):
    """Admin AND rep password login."""

    permission_classes = []
    authentication_classes = []

    def post(self, request):
        from django.contrib.auth import authenticate

        username = (request.data.get("username") or "").strip()
        password = request.data.get("password") or ""
        user = authenticate(request, username=username, password=password)
        if user is None:
            return Response(
                {"detail": "Invalid username or password.", "code": "invalid_credentials"},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        if not user.is_active:
            return Response(
                {"detail": "Account disabled.", "code": "inactive"},
                status=status.HTTP_403_FORBIDDEN,
            )
        if not (user.is_admin or user.role == "rep"):
            return Response(
                {
                    "detail": "Students sign in with their index number. Staff use this form.",
                    "code": "not_staff",
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            }
        )


class StudentLoginView(APIView):
    permission_classes = []
    authentication_classes = []

    def post(self, request):
        from apps.students.models import Student

        index = (request.data.get("index_number") or "").strip().upper()
        if not index:
            return Response(
                {"detail": "Index number is required.", "code": "missing"},
                status=status.HTTP_400_BAD_REQUEST,
            )
        student = (
            Student.objects.filter(index_number=index)
            .select_related("user")
            .first()
        )
        if student is None or student.user is None:
            return Response(
                {
                    "detail": "Index number not found. Contact your course rep.",
                    "code": "not_found",
                },
                status=status.HTTP_404_NOT_FOUND,
            )
        if not student.is_active or not student.user.is_active:
            return Response(
                {"detail": "Account inactive. Contact your course rep.", "code": "inactive"},
                status=status.HTTP_403_FORBIDDEN,
            )
        refresh = RefreshToken.for_user(student.user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(student.user).data,
                "student": {
                    "id": str(student.id),
                    "index_number": student.index_number,
                    "full_name": student.full_name,
                    "gender": student.gender,
                },
            }
        ) 