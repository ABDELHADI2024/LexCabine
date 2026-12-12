"""Seed initial admin user for LexCabinet.ma"""
from app.db.session import SessionLocal, engine
from app.db.base import Base
from app.models.user import User
from app.models.cabinet import Cabinet
from app.core.security import get_password_hash

Base.metadata.create_all(bind=engine)
db = SessionLocal()

existing = db.query(User).filter(User.email == "admin@lexcabinet.ma").first()
if not existing:
    cabinet = Cabinet(name="Cabinet LexCabinet (admin)")
    db.add(cabinet); db.flush()
    admin = User(
        cabinet_id=cabinet.id,
        full_name="Administrateur LexCabinet",
        email="admin@lexcabinet.ma",
        password_hash=get_password_hash("Admin2026!"),
        role="ASSOCIE_ADMIN",
        hourly_rate_mad=800.0,
        is_active=True,
    )
    db.add(admin)
    db.commit()
    print("✅ Admin créé : admin@lexcabinet.ma / Admin2026!")
else:
    print("Admin existe déjà.")

db.close()
