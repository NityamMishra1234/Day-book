import dev.daybook.pocket.CreditParser;
import java.util.Objects;

public final class CreditParserTest{
    private static int checks=0;
    private static void check(boolean ok,String label){
        checks++;
        if(!ok)throw new AssertionError(label);
    }
    private static void accepted(String text,long amount,String name){
        CreditParser.Result r=CreditParser.parse(text);
        check(r!=null&&r.amount==amount,"Wrong amount: "+text+" -> "+(r==null?"null":r.amount));
        if(name!=null)check(Objects.equals(name,r.name),"Wrong name: "+text+" -> "+r.name);
    }
    public static void main(String[] args){
        accepted("Rs. 1,250.00 credited to your a/c XX1234 from Arjun Sharma on 25-12-26. Available balance: INR 9,732.48",125000,"Arjun Sharma");
        accepted("You received ₹450 from Meera Singh via UPI. UTR 412345678901",45000,"Meera Singh");
        accepted("INR 1,23,456.70 has been credited in A/c ****0123 on 23-10-26. Ref no: 123456789012",12345670,null);
        accepted("SBI: A/C X0002 credited by Rs.500 on 11/06/25. Avl Bal Rs.2500.45",50000,null);
        accepted("₹0.01 received from Ravi",1,"Ravi");
        accepted("Received Rs 5,600.5 from Akhil at 12:03",560050,"Akhil");
        accepted("Your a/c is credited with INR2000.00. Avail. Bal: Rs.5600",200000,null);
        accepted("Anita sent you ₹99.00",9900,"Anita");
        accepted("Money received ₹3,25,000",32500000,null);
        accepted("₹1,250 received from Aman",125000,"Aman");
        accepted("INR 9.90 deposited to your account",990,null);
        accepted("Rs.100.00 credited to your account by UPI.",10000,null);
        for(String bad:new String[]{
            "OTP 123456 for ₹500.00", "₹100 debited, beneficiary credited", "₹250 received. OTP 123456",
            "₹50 transaction failed","You will be credited ₹1,000 tomorrow","₹10,000 request received from Arun",
            "Request received for INR 200","₹100 debited from your account","Credit limit increased to ₹50000",
            "Payment of Rs.300 is pending", "Balance Rs 2000", "Rs 0.00 credited", "Received INR 12,34.56",
            "₹20 cashback can be credited", "credited USD 70.00","Received Rs.1.234", "You received ₹1 and ₹2",
            "₹4,500 credited. Claim your reward", "₹1,000 not received", "Payment received of Rs 4.30 https://example.org",
            "Payment received Rs. 120,000,00", "PIN 4455 received for INR 200", "You received a collect request for ₹200",
            "Refund of ₹40 will be credited", "₹300 received, loan offer", "₹50 was not yet credited"
        })check(CreditParser.parse(bad)==null,"False credit: "+bad);
        CreditParser.Result a=CreditParser.parse("₹100 received from Asha. UPI Ref no: 412345678909");
        CreditParser.Result b=CreditParser.parse("Account credited by INR 100.00 from Asha, UTR 412345678909");
        check(a.key(1).equals(b.key(99999999)),"Reference de-duplication");
        check(!a.key(1).contains("412345678909"),"Raw reference leaked");
        System.out.println(checks+" credit parser checks passed.");
    }
}
